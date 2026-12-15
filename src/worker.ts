// Worker entry point: `node build/worker.js`. Runs a pass about every minute (ADR-0008).
import { createDatabase } from './lib/server/db';
import { systemClock } from './lib/server/ports/clock';
import { consoleAlerts } from './lib/server/ports/alerts';
import { createWorker } from './lib/server/worker';
import { mailFromEnvironment } from './lib/server/adapters/mail-from-environment';
import { createS3FileStore, s3SettingsFromEnvironment } from './lib/server/adapters/s3-file-store';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

// WORKER_PASS_INTERVAL_MS shortens the wait for the Playwright tests.
const PASS_INTERVAL_MS = Number(process.env.WORKER_PASS_INTERVAL_MS) || 60_000;
const db = createDatabase(url);
const files = createS3FileStore(s3SettingsFromEnvironment());
const worker = createWorker({
	db,
	files,
	clock: systemClock,
	alerts: consoleAlerts,
	mail: mailFromEnvironment(systemClock)
});

let timer: NodeJS.Timeout | undefined;
let stopping = false;

async function loop() {
	await worker.runPass();
	if (!stopping) timer = setTimeout(() => void loop(), PASS_INTERVAL_MS);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, () => {
		stopping = true;
		clearTimeout(timer);
		void db.$disconnect().finally(() => process.exit(0));
	});
}

void loop();
