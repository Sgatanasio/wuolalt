// Appointing an Administrator from a Playwright test, the way the operator does: with the built
// script against the database e2e/serve.ts started, whose URL it writes to DATABASE_URL_FILE.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const DATABASE_URL_FILE = path.join(import.meta.dirname, '..', '.e2e-database-url');

/** Makes the Member with this address an Administrator. They must have opened an account. */
export function appointAdministrator(email: string): void {
	execFileSync('node', ['build/appoint-administrator.js', email], {
		env: { ...process.env, DATABASE_URL: readFileSync(DATABASE_URL_FILE, 'utf8') },
		stdio: 'pipe'
	});
}
