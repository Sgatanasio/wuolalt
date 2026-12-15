import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore, FakeMail } from '../../testing/fakes';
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

let setUps = 0;
/**
 * Each test starts two hours after the previous one unless it says when, so the hourly rate
 * limits counted for the shared IP address of earlier tests don't apply.
 */
function setUp(start?: string) {
	setUps += 1;
	const clock = new FakeClock(start ?? new Date(Date.UTC(2026, 5, 1) + setUps * 2 * 60 * 60_000));
	const mail = new FakeMail();
	const membership = createMembership({ db: database.db, mail, clock, files: new FakeFileStore() });
	return { clock, mail, membership };
}

describe('requesting a sign-in code', () => {
	it('refuses an address outside @uco.es and sends nothing', async () => {
		const { mail, membership } = setUp();

		const result = await membership.requestCode({ email: 'ana@gmail.com', ip: '192.0.2.1' });

		expect(result).toEqual({ ok: false, reason: 'not-uco' });
		expect(mail.sent).toEqual([]);
	});

	it('sends at most 3 codes to an address an hour', async () => {
		const { clock, mail, membership } = setUp('2026-03-02T10:00:00Z');
		const email = newAddress();
		for (const ip of ['198.51.100.1', '198.51.100.2', '198.51.100.3']) {
			expect(await membership.requestCode({ email, ip })).toEqual({ ok: true });
		}

		expect(await membership.requestCode({ email, ip: '198.51.100.4' })).toEqual({
			ok: false,
			reason: 'rate-limited'
		});
		expect(mail.sent).toHaveLength(3);

		clock.advance(60 * 60_000);
		expect(await membership.requestCode({ email, ip: '198.51.100.5' })).toEqual({ ok: true });
	});

	it('sends at most 10 codes for one IP address an hour', async () => {
		const { clock, membership } = setUp('2026-03-03T10:00:00Z');
		const ip = '203.0.113.7';
		for (let i = 0; i < 10; i++) {
			expect(await membership.requestCode({ email: newAddress(), ip })).toEqual({ ok: true });
		}

		expect(await membership.requestCode({ email: newAddress(), ip })).toEqual({
			ok: false,
			reason: 'rate-limited'
		});

		clock.advance(60 * 60_000);
		expect(await membership.requestCode({ email: newAddress(), ip })).toEqual({ ok: true });
	});

	it('says so when the email can not be sent', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		mail.failing = true;

		expect(await membership.requestCode({ email, ip: '192.0.2.9' })).toEqual({
			ok: false,
			reason: 'mail-failed'
		});

		mail.failing = false;
		expect(await membership.requestCode({ email, ip: '192.0.2.9' })).toEqual({ ok: true });
		expect(mail.sent).toHaveLength(1);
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
		expect((await membership.signIn({ email: second, code, publicName: newName() })).ok).toBe(true);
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

	it('refuses even the right code after 5 wrong ones', async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		const code = codeIn(mail.sent[0].text);
		const wrong = code === '000000' ? '000001' : '000000';

		for (let i = 0; i < 5; i++) {
			expect(await membership.signIn({ email, code: wrong, publicName: newName() })).toEqual({
				ok: false,
				reason: 'invalid-code'
			});
		}

		expect(await membership.signIn({ email, code, publicName: newName() })).toEqual({
			ok: false,
			reason: 'invalid-code'
		});
	});
});

describe('sessions', () => {
	async function signedIn(start?: string) {
		const context = setUp(start);
		const email = newAddress();
		await context.membership.requestCode({ email, ip: '192.0.2.1' });
		const result = await context.membership.signIn({
			email,
			code: codeIn(context.mail.sent[0].text),
			publicName: newName()
		});
		if (!result.ok) throw new Error('could not sign in');
		return { ...context, session: result.session };
	}

	it('lasts 30 days', async () => {
		const { clock, membership, session } = await signedIn('2026-04-01T10:00:00Z');
		expect(session.expiresAt).toEqual(new Date('2026-05-01T10:00:00Z'));

		clock.advance(30 * 24 * 60 * 60_000 - 1);
		expect(await membership.memberForSession(session.token)).not.toBeNull();

		clock.advance(1);
		expect(await membership.memberForSession(session.token)).toBeNull();
	});

	it('ends when the Member signs out', async () => {
		const { membership, session } = await signedIn();

		await membership.signOut(session.token);

		expect(await membership.memberForSession(session.token)).toBeNull();
	});

	it('resolves an unknown token to nobody', async () => {
		const { membership } = setUp();
		expect(await membership.memberForSession('not-a-session')).toBeNull();
	});
});

describe('Public Names', () => {
	it("gives a Member's Public Name by identity, and none for an account that doesn't exist", async () => {
		const { mail, membership } = setUp();
		const email = newAddress();
		const publicName = newName();
		await membership.requestCode({ email, ip: '192.0.2.1' });
		const result = await membership.signIn({ email, code: codeIn(mail.sent[0].text), publicName });
		if (!result.ok) throw new Error('could not sign in');
		const member = await membership.memberForSession(result.session.token);

		expect(await membership.publicNameOf(member!.id)).toBe(publicName);
		expect(await membership.publicNameOf('00000000-0000-4000-8000-00000000dead')).toBeNull();
		expect(await membership.publicNameOf('not-an-identity')).toBeNull();
	});
});
