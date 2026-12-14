# Architecture

How wuolalt is built. The domain it serves is in `docs/context-map.md`, terms are in `GLOSSARY.md`, and the reasons for choices that are hard to reverse are in `docs/adr/`.

This document grows as decisions are made. So far it covers the structure of the backend and how the Subject rule is guaranteed.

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

## What fails when a boundary is crossed

| Violation | Caught by |
|---|---|
| Importing another context's internals, or an inner layer importing an outer one | `eslint-plugin-boundaries`, in the editor and in CI |
| A file that fits none of the known folders | The same |
| A lint rule that silently allows everything | A test with deliberately wrong imports, which must be refused |
| Using another context's tables, or forgetting to switch role | PostgreSQL, in tests and in production |
| A second foreign key between schemas | A test that reads PostgreSQL's list of foreign keys |

The import rules list what is allowed and forbid everything else.
