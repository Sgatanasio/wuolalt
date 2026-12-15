// The mail port for development and end-to-end tests: each message is written as a JSON file
// to a folder instead of being sent. Never used in production, where messages go through Brevo.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Clock } from '../ports/clock';
import type { Mail } from '../ports/mail';

export function createOutboxMail(dir: string, clock: Clock): Mail {
	return {
		async send(message) {
			await mkdir(dir, { recursive: true });
			// Named by time first so the newest message sorts last.
			const name = `${clock.now().getTime().toString().padStart(15, '0')}-${randomUUID()}.json`;
			await writeFile(path.join(dir, name), JSON.stringify(message));
		},

		// The outbox keeps no logs of its own; its files are development data.
		async eraseLogsFor() {}
	};
}
