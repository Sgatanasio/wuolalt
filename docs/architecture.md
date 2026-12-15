# Architecture

How wuolalt is built. The domain it serves is in `docs/context-map.md`, terms are in `GLOSSARY.md`, and the reasons for choices that are hard to reverse are in `docs/adr/`.

This document grows as decisions are made. So far it covers the structure of the backend, how the Subject rule is guaranteed, and how background work, events and erasure run.

## What runs

The five contexts form **one backend application** (ADR-0007), released as one build and run as two processes:

| Process | Does |
|---|---|
| **web** | Answers requests |
| **worker** | Reacts to events, erases files, sends messages and starts preview renders |

Neither process keeps state of its own, so a second copy of either can be added. Previews are rendered outside both, in a short-lived process with no network or secrets.

## Repository

One workspace holds the backend, the website, the preview renderer and the deployment files. Inside the backend package, each context is a folder:

```
backend/src/
├── document-publishing/
│   ├── index.ts          ← the only file others may import
│   ├── domain/
│   ├── application/
│   └── infrastructure/
├── academic-catalogue/
├── membership/
├── useful-marks/
├── discovery/            ← no domain/
├── shared/               ← technical code only
└── app/                  ← startup code and composition
```

## Layers inside a context

Dependencies point inwards only.

| Layer | Holds | May import |
|---|---|---|
| Domain | Aggregates and rules, in plain TypeScript | Its own domain, and no outside package unless it is listed |
| Application | One use case per action, and the interfaces it needs | Its own domain and application |
| Infrastructure | HTTP, PostgreSQL, storage and email, implementing those interfaces | Its own context, `shared/`, outside packages, and the `index.ts` of contexts it depends on in the context map |

Discovery has no domain layer, because it has no rules of its own to protect. Its queries use PostgreSQL directly.

## How contexts talk

- **Asking a question** is a direct call to the other context's `index.ts`. The asking context wraps it in an interface written in its own words, so its domain and application code never see the other's types.
- **"Is this Subject in use?"** goes against the direction of dependency. The Academic Catalogue defines the question as an interface, Document Publishing answers it, and the startup code connects the two.
- **Events** are defined by the context that announces them, as part of its `index.ts`.
- **Generic capabilities**, such as File Storage, are interfaces that each context declares in its own words and implements in its own infrastructure.

**Pages that need several contexts**, such as a Document's page, are put together by a thin composition layer in `app/`. It calls each context's `index.ts`, and holds no rules and no data. Searching and browsing come from Discovery alone.

**`shared/` is technical code only**: the transaction helper, event delivery, the clock and logging. It never holds a domain concept and never imports a context.

## Data

All contexts use one PostgreSQL database, with **one schema and one role per context**.

- A context reads and writes only its own schema. There are no joins or foreign keys across schemas, and other contexts' identities are stored as plain values. The one exception is the foreign key described below.
- The application connects with a login that has no access to any table. Each transaction first switches to its context's role, so one connection pool is enough.
- Discovery keeps its own copy of what it searches, filled by asking the other contexts.

## The Subject rule

A Published Document's Subject must exist at every moment (ADR-0005). Two things work together:

1. **A check beforehand** gives a clear answer. Document Publishing asks whether the Subject exists, and the Academic Catalogue asks whether it is in use.
2. **A foreign key** from Documents to Subjects gives the guarantee (ADR-0008). It catches a change that slips in after the check.

When the key refuses, the infrastructure layer recognises that constraint by name and returns the same refusal as the check, so the person never sees a server error. It isn't retried, because the Subject really is gone or in use. Any other database error stays an error.

These tests run against a real PostgreSQL:

| Test | Proves |
|---|---|
| **Forced overlaps:** hold one transaction open, confirm that the other is waiting, then finish the first. Covers publishing or correcting a Document's Subject against removing a Subject or a Degree, in both orders, and with the first undone | Whichever comes first wins, and the other is refused |
| A Published Document with no Subject is refused, and a Withdrawn Document doesn't prevent a removal | The key can't be bypassed with an empty Subject |
| PostgreSQL's own list of foreign keys has only this one crossing schemas | It stays the only exception |

## Background work

Everything that happens after a change, and outside the request that made it, is a **job** (ADR-0009). That covers:

- Reactions to another context's events.
- A context's own follow-up work: erasing a Withdrawn Document's files and Download Count, starting a preview render, sending a message to a Contributor, and asking the email service to forget an address.

Jobs live in PostgreSQL and the worker runs them with **graphile-worker**. Nothing else is used: no broker and no second store.

### Writing a job

- The transaction that makes the change also writes its jobs. If the change is undone, so are its jobs. If it commits, they exist.
- An event becomes **one job per reaction**. `shared/` expands it using a list of subscriptions put together in `app/`, so the announcing context never names who reacts.
- Context roles can't touch the queue's tables. They call one wrapper function in `shared/`, which runs with the queue owner's rights.
- A job is deleted as soon as it succeeds, so no history of events or messages is kept.

### Running a job

- **Every reaction re-reads its owner.** It takes only the identity from the job, asks the owner's `index.ts` what is true now, and makes its own copy match. A Document that isn't Published, or an account that no longer exists, means the copy is erased. Order, repeats and delays don't matter.
- **A job never gives up.** The wait between attempts grows to about six hours and stays there.
- **Logs and failure records never include a job's contents**, because a job may hold a title or an address until it finishes.

### Messages to a Contributor

- The message, with the title and reason, exists only inside its job.
- When the job runs, it asks Membership for the address. It sends nothing if the account has closed.
- The job is deleted when the email service accepts the message, which is what "delivered" means.
- A job older than 24 hours deletes itself unsent and records a warning without content.
- The email service is **Brevo** for now, set to store no message content, behind Notification's own interface.

### The hourly sweep

A scheduled job in the worker looks only for what should have been erased, and erases it:

| Context | Erases |
|---|---|
| Discovery | Documents that aren't Published, and names of accounts that no longer exist |
| Useful Marks | Marks on Documents that aren't Published, and marks given by accounts that no longer exist |
| Document Publishing | Contributors whose accounts no longer exist, and stored files of Documents that aren't Published |

It covers the race at the moment of withdrawal or closing, a reaction with a bug, and a restored backup. Copies that are only out of date are left to a Discovery rebuild.

### Rebuilding Discovery

A command run in the worker fills a fresh copy by paging through the other contexts' `index.ts`, using the same per-Document code as the reactions. When the copy is complete, Discovery switches to it in one step. It is run when Discovery's tables change shape, after a restore, or when its copy is suspect.

### Faults

| Signal | Kind |
|---|---|
| An erasure job unfinished six hours after it was written | Fault: whoever runs wuolalt is told |
| Anything the sweep had to erase | Warning |
| A message dropped unsent after 24 hours | Warning |

## What fails when a boundary is crossed

| Violation | Caught by |
|---|---|
| Importing another context's internals, or an inner layer importing an outer one | `eslint-plugin-boundaries`, in the editor and in CI |
| A file that fits none of the known folders | The same |
| A lint rule that silently allows everything | A test with deliberately wrong imports, which must be refused |
| Using another context's tables, or forgetting to switch role | PostgreSQL, in tests and in production |
| A second foreign key between schemas | A test that reads PostgreSQL's list of foreign keys |

The import rules list what is allowed and forbid everything else.
