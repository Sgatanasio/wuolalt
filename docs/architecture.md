# Architecture of the first version

How the first version of wuolalt is built and run. What it includes is in issue #36. The terms are in `GLOSSARY.md`, and the contexts in `docs/context-map.md`.

## Where it runs

- **k3s on a home laptop**, single node (ADR-0010). Visitors reach it through **Cloudflare Tunnel**, with the cache bypassed for the whole site.
- **PDFs** are in a **Scaleway** bucket in the EU, with versioning off. Withdrawal deletes the object.
- **Email** goes through **Brevo**, with no message bodies stored and the shortest log retention (ADR-0007). Sweego is the fallback.
- **Faults** reach the operator as **ntfy** push notifications with no content in them. An external uptime check reports when the site is down.

## The application

- One **TypeScript** application built with **SvelteKit**, rendered on the server, using **Prisma 7** on **PostgreSQL 17**.
- Each context is a folder with one public entry point. `eslint-plugin-boundaries` refuses imports that reach into another context, and each context's tables are in their own PostgreSQL schema. Discovery's copy is tables in its own schema.
- One image runs as two Deployments:
  - **web**: serves pages and forms, and streams every preview and download from the bucket after checking that the Document is still Published.
  - **worker**: runs the re-read loops (ADR-0008), sends pending messages, and checks for erasures that are late.
- **Backups** are an hourly CronJob that dumps the database to the bucket and deletes dumps more than 23 hours old (ADR-0009).

## How contexts react

Nothing is announced. Every minute or so, a reacting context compares what it holds with what the owner holds now, and fixes the difference (ADR-0008):

- **Discovery** re-reads Published Documents, the catalogue and Public Names.
- **Document Publishing** clears the Contributor of Documents whose account no longer exists.

**Messages to a Contributor** are rows in a table of pending messages, written in the same transaction as the Administrator's action. The worker sends them, and deletes them once sent or after 24 hours. Sign-in codes are sent at once while the person waits.

## Sign-in

- A one-time code is sent by email to an `@uco.es` address. It expires after 10 minutes and is erased once used. A session lasts 30 days.
- At most 3 codes per address an hour, and 10 per IP address an hour, behind Cloudflare Turnstile.

## Publishing a PDF

- A file is refused if it isn't a valid PDF, is larger than 50 MB, or is encrypted.
- The author and creator fields are removed before the Document is Published. From then on, the PDF never changes (ADR-0003).

## Erasure

- Every withdrawal and closed account appends its identity to a file in the bucket that keeps 25 hours of entries. A restore replays it before the site opens (ADR-0009).
- When an account closes, the worker asks Brevo to erase that address's logs.
- Logs never hold titles, descriptions, email addresses, or database errors that quote row data.

## Delivery

- **CI** runs on GitHub Actions: format, lint, typecheck, tests and build. It pushes one image to GHCR, tagged with the run number and the commit.
- **Flux** in the cluster applies the **Kustomize** manifests from the repo and deploys new images by committing their tag. Nothing outside the laptop connects to the cluster.
- **Secrets** are committed encrypted with **SOPS** and **age**. Flux decrypts them, and the key lives only on the laptop and in the operator's password manager.
- Only production runs on the laptop. Development uses `pnpm dev` against a PostgreSQL in Docker Compose. Changes to the manifests are tried in k3d first.

## Testing

- **Vitest** for the domain and application logic.
- Integration tests against a real PostgreSQL through **Testcontainers**: the re-read loops, withdrawal erasure, the pending-message table and the replay after a restore.
- A few **Playwright** tests of publish, browse and withdraw.

## Licence

AGPL-3.0.
