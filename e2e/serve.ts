// The end-to-end web server: a fresh PostgreSQL 17 in Docker with every migration applied, mail
// written to the outbox folder instead of sent, and Turnstile off. Playwright runs it.
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { OUTBOX_DIR } from './outbox.ts';

const port = process.env.E2E_PORT ?? '4173';
const database = await new PostgreSqlContainer('postgres:17-alpine').start();
const env = {
	...process.env,
	DATABASE_URL: database.getConnectionUri(),
	MAIL_OUTBOX_DIR: OUTBOX_DIR
};
delete env.TURNSTILE_SITE_KEY;
delete env.TURNSTILE_SECRET_KEY;
delete env.BREVO_API_KEY;

rmSync(OUTBOX_DIR, { recursive: true, force: true });
execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { env, stdio: 'inherit' });
execFileSync('pnpm', ['build'], { env, stdio: 'inherit' });
const server = spawn('pnpm', ['exec', 'vite', 'preview', '--port', port, '--strictPort'], {
	env,
	stdio: 'inherit'
});

async function stop() {
	server.kill();
	await database.stop();
	process.exit(0);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
server.on('exit', () => void stop());
