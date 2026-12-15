// The server Playwright tests run against: `pnpm build` first, then `node e2e/serve.ts`.
// Starts a throwaway PostgreSQL 17 (Testcontainers), applies the migrations, loads
// e2e/catalogue.json, and runs the built worker and web server against it on port 4173
// (E2E_PORT). Mail is written to the outbox folder instead of sent (e2e/outbox.ts), and
// Turnstile is off.
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { rmSync } from 'node:fs';
import { OUTBOX_DIR } from './outbox.ts';

const PORT = process.env.E2E_PORT ?? '4173';

const container = await new PostgreSqlContainer('postgres:17-alpine').start();
const env: NodeJS.ProcessEnv = {
	...process.env,
	DATABASE_URL: container.getConnectionUri(),
	PORT,
	ORIGIN: `http://localhost:${PORT}`,
	MAIL_OUTBOX_DIR: OUTBOX_DIR
};
delete env.BREVO_API_KEY;
delete env.TURNSTILE_SITE_KEY;
delete env.TURNSTILE_SECRET_KEY;
rmSync(OUTBOX_DIR, { recursive: true, force: true });

execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { env, stdio: 'pipe' });
execFileSync('node', ['build/load-catalogue.js', 'e2e/catalogue.json'], { env, stdio: 'inherit' });

const children: ChildProcess[] = [
	spawn('node', ['build/worker.js'], { env, stdio: 'inherit' }),
	spawn('node', ['build'], { env, stdio: 'inherit' })
];

async function stop() {
	for (const child of children) child.kill();
	await container.stop();
	process.exit(0);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void stop());
