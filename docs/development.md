# Development

How to work on the code. What it does and why is in `docs/architecture.md`, `docs/context-map.md` and `GLOSSARY.md`. How it is deployed is in `docs/deployment.md`.

## Commands

Node 26 (`.nvmrc`) and pnpm 10 (`packageManager` in `package.json`). Docker is needed for the database and the integration tests.

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies. |
| `docker compose up -d` | Start PostgreSQL 17 on `localhost:5432` (user, password and database `wuolalt`) and MinIO on `localhost:9000` with the bucket `wuolalt` (the S3 settings in `.env.example`). |
| `pnpm db:migrate` | Apply `prisma/migrations` to `DATABASE_URL` (defaults to the Compose database). |
| `pnpm db:generate` | Generate the Prisma client into `src/lib/server/db/generated` (gitignored). `pnpm install` runs it; run it again after changing `prisma/schema.prisma`. |
| `pnpm catalogue:load <file.json>` | Load or correct the catalogue in `DATABASE_URL`. `catalogue/example.json` is a small example; the format is described in `src/lib/server/contexts/academic-catalogue/catalogue-file.ts`. Discovery shows it after the worker's next pass. |
| `pnpm admin:appoint <email>` | Make the Member with this address an Administrator in `DATABASE_URL`. They must have opened an account first. In the cluster: `node build/appoint-administrator.js <email>` in the web or worker image. There is no screen for it. |
| `pnpm admin:revoke <email>` | Make the Member with this address no longer an Administrator in `DATABASE_URL`; their account and Documents stay. In the cluster: `node build/revoke-administrator.js <email>` in the web or worker image. |
| `pnpm dev` | Run the web app on http://localhost:5173. |
| `pnpm format` / `pnpm format:check` | Prettier. Markdown and agent files are not formatted. |
| `pnpm lint` | ESLint, including the context boundaries. |
| `pnpm typecheck` | `svelte-check`. |
| `pnpm test` | Vitest: unit and integration tests. Integration tests start Docker containers. |
| `pnpm test:e2e` | Playwright. Builds the app and runs `e2e/serve.ts`: a throwaway PostgreSQL and MinIO in Docker, migrated and loaded with `e2e/catalogue.json`, with the built worker and web server against them. First run `pnpm exec playwright install chromium`. |
| `pnpm build` | Build the web server into `build/`, the worker into `build/worker.js`, and the catalogue and Administrator scripts into `build/load-catalogue.js`, `build/appoint-administrator.js` and `build/revoke-administrator.js`. |

CI (`.github/workflows/ci.yml`) runs the same commands, then builds the Docker image. On `main` it pushes the image to GHCR tagged `main-<run number>-<commit SHA>`, and Flux deploys it (`docs/deployment.md`).

## Where things are

- **Contexts**: `src/lib/server/contexts/<context>/index.ts` is each context's only public entry point: `document-publishing`, `academic-catalogue`, `membership`, `discovery`. Other files in a context's folder are its internals. Lint fails if anything outside the folder imports them (`eslint-plugin-boundaries`, configured in `eslint.config.js`).
- **Database**: `prisma/schema.prisma`. Each context's tables live in a PostgreSQL schema named after it (`document_publishing`, `academic_catalogue`, `membership`, `discovery`): give each model `@@schema("<schema>")`. `src/lib/server/db.ts` creates the client. Write migrations with `pnpm exec prisma migrate dev --name <name>` against the Compose database.
- **Ports**: `src/lib/server/ports/` holds the interfaces for the file store, mail, clock and alerts. Code takes them as arguments; it never calls `new Date()` or a provider directly. Alerts carry a fixed code, never content. The file store hands files out as streams, so web never holds a whole PDF to serve it.
- **Fakes**: `src/lib/server/testing/fakes.ts` has an in-memory fake of each port (`FakeClock`, `FakeMail`, `FakeFileStore`, `FakeAlerts`). Each records what it was given in a public field.
- **Web entry point**: SvelteKit, `src/routes/`. The site is in Spanish (`<html lang="es">`). Routes get the database and contexts from `src/lib/server/web.ts`, which creates one client per process on first use. Readers browse `/universidades/<id>`, `/grados/<id>` and `/asignaturas/<id>`, keyed by the catalogue file's identities.
- **Look**: `src/app.css` holds the colours, fonts and shared classes (`cover`, `wire`, `cards`, `card`, `split`, `button`, `alert`), taken from the mockups in `frontend-design/`. Pages use those classes and add styles of their own for what only they have. `src/lib/components/` holds the shared pieces: `DocumentCard`, `CatalogueSearch`, `DegreeName`, `Icon`, and `BookIllustration`, the three.js books on `/entrar` (`src/lib/books.ts`), which are fetched only once they are on screen. Fonts come from npm packages and are served by the app: never load fonts, styles or scripts from another host, because it would receive every visitor's IP address (Turnstile, on the sign-in page, is the one exception and is in the privacy notice).
- **Fields of study**: `src/lib/degree-fields.ts` says which field each Degree is shown under and the colour of its covers. It is presentation only, keyed by the Degree's catalogue `id`. After adding a Degree to the catalogue, add it there too: until then it is shown under "Otros grados" in grey, and a test fails if it is in `catalogue/uco.json`.
- **Finding a Degree or Subject**: Discovery's `find(text, limit)` matches names, ignoring accents and capitals. The search box asks `/buscar/sugerencias` for suggestions, and without JavaScript submits to `/buscar`. It doesn't search Documents.
- **Name**: people see "Heylenn" on the site and in its emails. The repo, the database, the bucket and the cluster are still named `wuolalt`.
- **Adapters**: `src/lib/server/adapters/` holds the production side of the ports and other outside services: `brevo-mail.ts` (mail), `turnstile.ts` (Cloudflare Turnstile), `s3-file-store.ts` (the bucket), and `outbox-mail.ts`, which writes each message as a JSON file for development and the Playwright tests. Their tests run against local stub servers, or for the bucket a MinIO container (`startTestBucket()` in `src/lib/server/testing/minio.ts`); never call the real APIs from a test.
- **Configuration**: environment variables, read only by the entry points: `src/lib/server/web.ts` for web, and `src/worker.ts`, `src/load-catalogue.ts`, `src/appoint-administrator.ts` and `src/revoke-administrator.ts`. The settings web and the worker both need are read by two functions only they call, `mailFromEnvironment()` (`src/lib/server/adapters/mail-from-environment.ts`) and `s3SettingsFromEnvironment()` (`src/lib/server/adapters/s3-file-store.ts`), so both read them the same way. Nothing else reads `process.env`; code below the entry points takes its settings as arguments. Mail goes through Brevo when `BREVO_API_KEY` and `MAIL_FROM` are set, otherwise to files in `MAIL_OUTBOX_DIR` (`pnpm dev`: open the newest file there to find your sign-in code). Turnstile is on only when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are both set; Cloudflare's test keys are in `.env.example`. PDFs go to the bucket named by `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`, all required. The built server refuses request bodies over `BODY_SIZE_LIMIT`, which the image sets to `60M` so a 50 MB PDF fits; `/publicar` answers a body over it with the same "más de 50 MB" refusal as a smaller file over 50 MB. Behind Cloudflare Tunnel set `ADDRESS_HEADER=cf-connecting-ip` so the rate limit per IP address sees the visitor's address, not the tunnel's.
- **The signed-in Member**: `src/hooks.server.ts` resolves the session cookie into `event.locals.member` (a `Member` from Membership, or `null`) on every request. In a `load` or action, read `locals.member`; redirect to `/entrar` when it is `null` and the page needs a Member. The root layout passes `publicName` to every page.
- **Documents**: `/publicar` publishes (Members only), `/documentos/<id>` is a Document's page, and `/documentos/<id>/pdf` and `/documentos/<id>/descargar` stream its PDF inline or as a download through `src/lib/server/pdf-response.ts`, only while it is Published. Never link or redirect to the bucket. `/mis-documentos` lists the signed-in Member's Documents and `/documentos/<id>/corregir` corrects one; the form sends only the details the person changed, so a correction made meanwhile to another detail is kept. `/documentos/<id>/retirar` withdraws one after warning that it can't be undone; a Withdrawn Document's link answers 410 with only "Este documento se ha retirado." (`src/routes/+error.svelte` shows errors). `src/lib/server/document-form.ts` holds what the publish and correct forms share. `src/lib/document-labels.ts` writes Document Types and Academic Years in Spanish; an Academic Year is stored as the year it starts (2025 is 2025–26).
- **Catalogue identities**: Universities, Degrees and Subjects are identified by the slug `id` the operator gives them in the catalogue file. Other contexts store that id.
- **Worker entry point**: `src/worker.ts` runs `createWorker(...).runPass()` from `src/lib/server/worker/` every minute (`WORKER_PASS_INTERVAL_MS` changes that; `e2e/serve.ts` sets one second). New loops go in the pass. The worker needs the same `S3_*` settings as web.
- **Withdrawal** (`withdrawal.ts` in Document Publishing): `withdrawDocument(deps, id, by)` locks the row (`FOR UPDATE`), erases every detail and sets `state = 'withdrawn'` in one transaction, so a correction waiting on the row finds it Withdrawn and changes nothing. A check constraint holds each state to its columns, and a trigger refuses any update from Withdrawn back to Published. After the commit it appends the identity to the erasure file and deletes the PDF; the row keeps `file_key` until both are done, so a Withdrawn row with a `file_key` is an unfinished erasure, which `finishErasures()` retries on every worker pass. An Administrator's withdrawal passes a `Withdrawer` with `administratorId` and `reason`, through the same function.
- **Administrators** (`administration.ts` in Document Publishing, `createAdministration(...)`, route `/documentos/<id>/administrar`): withdraw any Document with a reason, and correct any Document's Subject, Academic Year or Document Type, Contributor or none. Each asks Membership's `createMemberDirectory(db).isAdministrator(id)` first and refuses anyone else with `not-administrator`. A reason that is empty or longer than 2000 characters (`WITHDRAWAL_REASON_MAX_LENGTH`) is refused, never cut short. The reason is kept on the Withdrawn row and read only through `withdrawalReason(administratorId, documentId)`; `document()` never returns it.
- **Pending messages** (`document_publishing.pending_message`, `notifications.ts`): an Administrator's withdrawal or correction writes the Contributor's message (recipient's member identity, subject, body with the title and the reason or what changed) in the same transaction as the action, so mail never blocks or undoes it. The worker's pass (`createNotifications(...).runPass()`) first deletes messages 24 hours old, then looks each recipient's address up with `emailOf` at send time: a closed account gives `null` and the message is deleted unsent. A sent message is deleted; one that fails stays for the next pass and the pass raises `worker-pass-failed`. No address is stored in the table. The worker sends with the same mail settings as web (`mailFromEnvironment()`).
- **The erasure file** (`src/lib/server/erasure/`, ADR-0009): `createErasureFile({ db, files, clock })` keeps `erasures.json` in the bucket. `append({ kind: 'document' | 'account', id })` records an identity with the current time, keeps one entry per identity and drops entries older than 25 hours; `entries()` reads them for the replay after a restore. Append only after the erasure is committed. Appends read and rewrite the file under a PostgreSQL advisory lock, so web and worker never lose each other's entries. It holds identities and timestamps only.
- **Discovery's pass** (`createDiscovery(...).runPass()`) reads the owners' present state through narrow readers that need only the database: `createAcademicCatalogue(db)`, `createDocumentListing(db)` from Document Publishing (every Published Document) and `createPublicNames(db)` from Membership (the Public Names of open accounts). It copies what they give and erases from its copy whatever they no longer give, so a withdrawal or account closure needs no change in Discovery: once the owner stops returning the Document or the Public Name, the next pass erases it. Keep the readers returning only what is Published and open now.
- **Closing an account** (`closing.ts` in Membership, ADR-0004): `membership.closeAccount(memberId)` deletes the account, its sessions and its unused codes in one transaction, which also writes an `unfinished_closure` row (identity and address). After the commit it appends `{ kind: 'account', id }` to the erasure file and asks the mail port to erase the address's logs (`eraseLogsFor`, Brevo's `DELETE /v3/smtp/log/{email}`); each done step is marked on the row, and the row goes once both are done. `finishClosures()` retries what is left on every worker pass, and fails the pass (an alert) while anything is. **The address is kept at most 24 hours** (`LOG_ERASURE_RETRY_MS`): after that it is erased from the row even if the email service never answered, and the operator has had a day of alerts to fix it. `/cuenta/cerrar` warns and closes; `/mis-documentos` links to it.
- **Account Closed in Document Publishing**: `createContributorPass({ db, accounts: createOpenAccounts(db) }).runPass()` clears the Contributor of every Published Document whose account no longer exists. The worker runs it before Discovery's pass, so one pass both clears the link and drops the Public Name from Discovery. It reads only the present, so a Document Published as its Contributor's account closes is cleared too. A Contributor identity that never was a Member is cleared as well: tests that run the worker must publish as a real account.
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

`src/lib/server/worker/worker.integration.test.ts` is the worked example; `src/lib/server/contexts/membership/membership.integration.test.ts` shows signing a Member in with `FakeMail` and moving `FakeClock` past a time limit. One container per test file; tests in a file share it, so don't rely on an empty database between tests.

To have a Published Document, load a Subject with `createAcademicCatalogue(db).load(...)` and publish through the entry point with a `FakeFileStore`. `makePdf()` in `src/lib/server/testing/pdfs` makes a valid one-page PDF (pass `author` and `creator` to fill them); `encryptedPdf()` gives an encrypted one:

```ts
const publishing = createDocumentPublishing({ db, files: new FakeFileStore(), clock, catalogue: createAcademicCatalogue(db) });
const published = await publishing.publish({
	contributorId: memberId, // any UUID; Document Publishing doesn't check it against Membership
	sharingDeclared: true,
	pdf: await makePdf(),
	title: 'Apuntes', description: '', subjectId: 'gii-calculo', academicYear: 2025, documentType: 'notes'
});
```

`src/lib/server/contexts/document-publishing/publishing.integration.test.ts` is the worked example.

## Writing a Playwright test

Name it `e2e/*.e2e.ts`. The worker runs its first pass as the server starts, so wait for what it copies into Discovery with `expect(...).toPass()` rather than assuming it is there. Data every test needs at start goes in `e2e/serve.ts`.

To sign in, call `openAccount(page)` from `e2e/member.ts`: it opens an account with a new address and Public Name and leaves the page signed in. It goes through `/entrar` and takes the code with `signInCodeSentTo(email)` from `e2e/outbox.ts`, which reads the mail the server wrote to its outbox folder. `e2e/publish.e2e.ts` publishes a Document through `/publicar`. The server reads the visitor's IP address from the `x-e2e-address` header; `openAccount` gives each page its own, so tests don't share the limit of 10 codes per IP address an hour. Use it rather than signing in by hand. To make that Member an Administrator, pass their address to `appointAdministrator(email)` from `e2e/administrator.ts`, which runs the operator's script against the test database (`e2e/administer.e2e.ts`).

After `page.goto` to a page with a form, pass `{ waitUntil: 'networkidle' }` before filling it: hydration empties fields filled before it finishes, and the form then silently fails to submit. Pages reached by clicking a link are already hydrated. Use a new address and Public Name in each test (for example with `Date.now()`), since tests share the database. For the same reason, never publish into or move a Document to Sistemas Operativos (`gii-sistemas-operativos` in `e2e/catalogue.json`): `e2e/browse.e2e.ts` needs it empty, and CI runs the files one at a time in alphabetical order, so a test that runs earlier would fill it. Set `E2E_PORT` to run the tests on a port other than 4173, for example when several checkouts run them at once.

## Surprises

- SvelteKit 3 uses Node subpath imports: `#lib/...` instead of `$lib/...`, and they need the file extension. Import a context from a route as `#lib/server/contexts/membership/index.ts`.
- Prisma 7 has no URL in `schema.prisma`; it is in `prisma.config.ts`, which reads `DATABASE_URL`. The client talks to PostgreSQL through `@prisma/adapter-pg`.
- `prisma` is a runtime dependency so the image can run migrations.
- MinIO no longer publishes Docker images, and `minio/minio` can't be pulled. Tests, `e2e/serve.ts` and Compose use the community fork's build, `pgsty/minio`.
- Every image is pinned by digest, with its tag kept for reading: `node` in the `Dockerfile`, PostgreSQL and MinIO in `compose.yaml`. Tests and `e2e/serve.ts` start the images named in `compose.yaml` (`src/lib/server/testing/images.ts`), so change them there only. Dependabot (`.github/dependabot.yml`) proposes new digests.
- pdf-lib only reports encryption reliably when loaded with `ignoreEncryption: true` and then asked `isEncrypted`; loading an encrypted PDF otherwise can fail as if it were invalid.
- The boundary test (`src/lib/server/contexts/boundaries.test.ts`) writes throwaway files into the context folders while it runs, because ESLint's type-aware parser and import resolver only work on files that exist. If a run is killed, delete any `__boundaries-test-*` files it left behind.
