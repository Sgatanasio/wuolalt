import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeMail } from '../../testing/fakes';
import { createMembership } from './index';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

let addresses = 0;
/** A new `@uco.es` address for each test, since tests share the database. */
function newAddress(): string {
	addresses += 1;
	return `i${addresses}x${Date.now()}@uco.es`;
}

function codeIn(text: string): string {
	const match = /\b(\d{6})\b/.exec(text);
	if (!match) throw new Error('no code in the email');
	return match[1];
}

function setUp(start = '2026-03-01T10:00:00Z') {
	const clock = new FakeClock(start);
	const mail = new FakeMail();
	const membership = createMembership({ db: database.db, mail, clock });
	return { clock, mail, membership };
}

describe('requesting a sign-in code', () => {
	it('refuses an address outside @uco.es and sends nothing', async () => {
		const { mail, membership } = setUp();

		const result = await membership.requestCode({ email: 'ana@gmail.com', ip: '192.0.2.1' });

		expect(result).toEqual({ ok: false, reason: 'not-uco' });
		expect(mail.sent).toEqual([]);
	});
});

describe('signing in', () => {
	it('opens an account with a Public Name using the emailed code', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();

		expect(await membership.requestCode({ email, ip: '192.0.2.1' })).toEqual({ ok: true });
		expect(mail.sent).toHaveLength(1);
		expect(mail.sent[0].to).toBe(email);

		const signedIn = await membership.signIn({
			email,
			code: codeIn(mail.sent[0].text),
			publicName: 'Ana'
		});

		expect(signedIn.ok).toBe(true);
		if (!signedIn.ok) return;
		const member = await membership.memberForSession(signedIn.session.token);
		expect(member).toMatchObject({ publicName: 'Ana', isAdministrator: false });
	});
});
