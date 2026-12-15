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

let names = 0;
function newName(): string {
	names += 1;
	return `Nombre ${names} ${Date.now()}`;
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

	it('accepts a code only once', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		const code = codeIn(mail.sent[0].text);

		expect((await membership.signIn({ email, code, publicName: newName() })).ok).toBe(true);
		expect(await membership.signIn({ email, code })).toEqual({ ok: false, reason: 'invalid-code' });
	});

	it('refuses a code once 10 minutes have passed', async () => {
		const { clock, mail, membership } = setUp();
		const email = newAddress();
		await membership.requestCode({ email, ip: '192.0.2.1' });

		clock.advance(10 * 60_000);

		expect(
			await membership.signIn({ email, code: codeIn(mail.sent[0].text), publicName: newName() })
		).toEqual({ ok: false, reason: 'invalid-code' });
	});

	it('signs a returning Member in without asking for a Public Name again', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		const publicName = newName();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		await membership.signIn({ email, code: codeIn(mail.sent[0].text), publicName });

		await membership.requestCode({ email, ip: '192.0.2.1' });
		const again = await membership.signIn({ email, code: codeIn(mail.sent[1].text) });

		expect(again.ok).toBe(true);
		if (!again.ok) return;
		expect(await membership.memberForSession(again.session.token)).toMatchObject({ publicName });
	});

	it('asks for a Public Name on the first sign-in and keeps the code for the next try', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		const code = codeIn(mail.sent[0].text);

		expect(await membership.signIn({ email, code })).toEqual({
			ok: false,
			reason: 'public-name-required'
		});
		expect((await membership.signIn({ email, code, publicName: newName() })).ok).toBe(true);
	});

	it('refuses a Public Name already taken by an open account, whatever its case', async () => {
		const { mail, membership } = setUp();
		const taken = newName();
		const first = newAddress();
		await membership.requestCode({ email: first, ip: '192.0.2.1' });
		await membership.signIn({ email: first, code: codeIn(mail.sent[0].text), publicName: taken });

		const second = newAddress();
		await membership.requestCode({ email: second, ip: '192.0.2.1' });
		const code = codeIn(mail.sent[1].text);

		expect(
			await membership.signIn({ email: second, code, publicName: taken.toUpperCase() })
		).toEqual({ ok: false, reason: 'public-name-taken' });
		expect((await membership.signIn({ email: second, code, publicName: newName() })).ok).toBe(
			true
		);
	});

	it('refuses a blank Public Name or one longer than 40 characters', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		const code = codeIn(mail.sent[0].text);

		for (const publicName of ['   ', 'x'.repeat(41)]) {
			expect(await membership.signIn({ email, code, publicName })).toEqual({
				ok: false,
				reason: 'public-name-invalid'
			});
		}
	});
});
