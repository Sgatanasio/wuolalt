# Architecture

How wuolalt is built. The domain it serves is in `docs/context-map.md`, terms are in `GLOSSARY.md`, and the reasons for choices that are hard to reverse are in `docs/adr/`.

This document grows as decisions are made. So far it covers the structure of the backend.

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

- A context reads and writes only its own schema. There are no joins or foreign keys across schemas, and other contexts' identities are stored as plain values. Guaranteeing ADR-0005 may need one documented exception.
- The application connects with a login that has no access to any table. Each transaction first switches to its context's role, so one connection pool is enough.
- Discovery keeps its own copy of what it searches, filled by asking the other contexts.

## What fails when a boundary is crossed

| Violation | Caught by |
|---|---|
| Importing another context's internals, or an inner layer importing an outer one | `eslint-plugin-boundaries`, in the editor and in CI |
| A file that fits none of the known folders | The same |
| A lint rule that silently allows everything | A test with deliberately wrong imports, which must be refused |
| Using another context's tables, or forgetting to switch role | PostgreSQL, in tests and in production |

The import rules list what is allowed and forbid everything else.
