// The server Playwright tests run against: `pnpm build` first, then `node e2e/serve.ts`.
// Starts a throwaway PostgreSQL 17 (Testcontainers), applies the migrations, loads
// e2e/catalogue.json, starts a MinIO with an empty bucket for the PDFs, and runs the built
// worker and web server against them on port 4173 (E2E_PORT). Mail is written to the outbox folder instead of sent (e2e/outbox.ts), and
// Turnstile is off.
import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { MinioContainer } from '@testcontainers/minio';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { rmSync } from 'node:fs';
import { OUTBOX_DIR } from './outbox.ts';

const PORT = process.env.E2E_PORT ?? '4173';

const container = await new PostgreSqlContainer('postgres:17-alpine').start();
// MinIO no longer publishes images; this is the community fork's build of it.
const minio = await new MinioContainer('pgsty/minio:RELEASE.2026-08-04T00-00-00Z').start();
const s3 = {
	S3_ENDPOINT: minio.getConnectionUrl(),
	S3_REGION: 'us-east-1',
	S3_BUCKET: 'wuolalt-e2e',
	S3_ACCESS_KEY_ID: minio.getUsername(),
	S3_SECRET_ACCESS_KEY: minio.getPassword()
};
const client = new S3Client({
	endpoint: s3.S3_ENDPOINT,
	region: s3.S3_REGION,
	forcePathStyle: true,
	credentials: { accessKeyId: s3.S3_ACCESS_KEY_ID, secretAccessKey: s3.S3_SECRET_ACCESS_KEY }
});
await client.send(new CreateBucketCommand({ Bucket: s3.S3_BUCKET }));
client.destroy();
const env: NodeJS.ProcessEnv = {
	...process.env,
	DATABASE_URL: container.getConnectionUri(),
	PORT,
	ORIGIN: `http://localhost:${PORT}`,
	MAIL_OUTBOX_DIR: OUTBOX_DIR,
	BODY_SIZE_LIMIT: '60M',
	// A pass every second, so the tests don't wait a minute for Discovery to catch up.
	WORKER_PASS_INTERVAL_MS: '1000',
	// The visitor's IP address is read from this header, which playwright.config.ts sends and
	// e2e/member.ts changes for each new Member.
	ADDRESS_HEADER: 'x-e2e-address',
	...s3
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
	await Promise.all([container.stop(), minio.stop()]);
	process.exit(0);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void stop());
