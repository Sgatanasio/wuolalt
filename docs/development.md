# Development

How to work on the code. What it does and why is in `docs/architecture.md`, `docs/context-map.md` and `GLOSSARY.md`.

## Commands

Node 26 (`.nvmrc`) and pnpm 10 (`packageManager` in `package.json`). Docker is needed for the database and the integration tests.

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies. |
| `docker compose up -d` | Start PostgreSQL 17 on `localhost:5432` (user, password and database `wuolalt`). |
| `pnpm db:migrate` | Apply `prisma/migrations` to `DATABASE_URL` (defaults to the Compose database). |
| `pnpm db:generate` | Generate the Prisma client into `src/lib/server/db/generated` (gitignored). `pnpm install` runs it; run it again after changing `prisma/schema.prisma`. |
| `pnpm dev` | Run the web app on http://localhost:5173. |
| `pnpm format` / `pnpm format:check` | Prettier. Markdown and agent files are not formatted. |
| `pnpm lint` | ESLint, including the context boundaries. |
| `pnpm typecheck` | `svelte-check`. |
| `pnpm test` | Vitest: unit and integration tests. Integration tests start Docker containers. |
| `pnpm test:e2e` | Playwright. Builds the app and serves it with `vite preview`. First run `pnpm exec playwright install chromium`. |
| `pnpm build` | Build the web server into `build/` and the worker into `build/worker.js`. |

CI (`.github/workflows/ci.yml`) runs the same commands, then builds the Docker image. On `main` it pushes the image to GHCR tagged with the commit SHA.

## Where things are

- **Contexts**: `src/lib/server/contexts/<context>/index.ts` is each context's only public entry point: `document-publishing`, `academic-catalogue`, `membership`, `discovery`. Other files in a context's folder are its internals. Lint fails if anything outside the folder imports them (`eslint-plugin-boundaries`, configured in `eslint.config.js`).
- **Database**: `prisma/schema.prisma`. Each context's tables live in a PostgreSQL schema named after it (`document_publishing`, `academic_catalogue`, `membership`, `discovery`): give each model `@@schema("<schema>")`. `src/lib/server/db.ts` creates the client. Write migrations with `pnpm exec prisma migrate dev --name <name>` against the Compose database.
- **Ports**: `src/lib/server/ports/` holds the interfaces for the file store, mail, clock and alerts. Code takes them as arguments; it never calls `new Date()` or a provider directly. Alerts carry a fixed code, never content.
- **Fakes**: `src/lib/server/testing/fakes.ts` has an in-memory fake of each port (`FakeClock`, `FakeMail`, `FakeFileStore`, `FakeAlerts`). Each records what it was given in a public field.
- **Web entry point**: SvelteKit, `src/routes/`. The site is in Spanish (`<html lang="es">`).
- **Worker entry point**: `src/worker.ts` runs `createWorker(...).runPass()` from `src/lib/server/worker/` every minute. New loops go in the pass.
- **Image**: `Dockerfile`. The default command runs the web server; the worker Deployment runs `node build/worker.js`; migrations run with `node_modules/.bin/prisma migrate deploy`.

## Writing an integration test

Name it `*.integration.test.ts` next to the code. `startTestDatabase()` starts a fresh PostgreSQL 17 container and applies every migration; build the code under test with the fakes:

```ts
import { afterAll, beforeAll, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../testing/database';
import { FakeAlerts, FakeClock } from '../testing/fakes';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

it('does the thing', async () => {
	const clock = new FakeClock('2026-03-01T10:00:00Z');
	// ...build with database.db, clock, new FakeAlerts(), then assert through the public interface
});
```

`src/lib/server/worker/worker.integration.test.ts` is the worked example. One container per test file; tests in a file share it, so don't rely on an empty database between tests.

## Surprises

- SvelteKit 3 uses Node subpath imports: `#lib/...` instead of `$lib/...`, and they need the file extension. Import a context from a route as `#lib/server/contexts/membership/index.ts`.
- Prisma 7 has no URL in `schema.prisma`; it is in `prisma.config.ts`, which reads `DATABASE_URL`. The client talks to PostgreSQL through `@prisma/adapter-pg`.
- `prisma` is a runtime dependency so the image can run migrations.
- The boundary test (`src/lib/server/contexts/boundaries.test.ts`) writes throwaway files into the context folders while it runs, because ESLint's type-aware parser and import resolver only work on files that exist. If a run is killed, delete any `__boundaries-test-*` files it left behind.
