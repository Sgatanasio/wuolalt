// The mail fake the end-to-end app sends to: each message is a JSON file in this folder
// (MAIL_OUTBOX_DIR, set by e2e/serve.ts).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export const OUTBOX_DIR = path.join(import.meta.dirname, '..', '.e2e-outbox');

interface OutboxMessage {
	to: string;
	subject: string;
	text: string;
}

/** The newest message sent to `to`, waiting up to 10 seconds for it. */
export async function lastMessageTo(to: string): Promise<OutboxMessage> {
	for (let tries = 0; tries < 50; tries++) {
		const files = (await readdir(OUTBOX_DIR).catch(() => [])).sort().reverse();
		for (const file of files) {
			const message = JSON.parse(
				await readFile(path.join(OUTBOX_DIR, file), 'utf8')
			) as OutboxMessage;
			if (message.to === to) return message;
		}
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	throw new Error('no message arrived');
}

/** The sign-in code in the newest message sent to `to`. */
export async function signInCodeSentTo(to: string): Promise<string> {
	const { text } = await lastMessageTo(to);
	const match = /\b(\d{6})\b/.exec(text);
	if (!match) throw new Error('no code in the message');
	return match[1];
}
