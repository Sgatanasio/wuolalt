// Closing an account (ADR-0004): it takes effect at once, and what it leaves outside the
// database (the erasure file, the email service's logs) is erased after it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore, FakeMail } from '../../testing/fakes';
import { createErasureFile } from '../../erasure';
import {
	LOG_ERASURE_RETRY_MS,
	createMembership,
	createOpenAccounts,
	createPublicNames
} from './index';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

let unique = 0;
function newAddress(): string {
	unique += 1;
	return `cierre${unique}x${Date.now()}@uco.es`;
}
function newName(): string {
	unique += 1;
	return `Cierre ${unique} ${Date.now()}`;
}

function codeIn(text: string): string {
	const match = /\b(\d{6})\b/.exec(text);
	if (!match) throw new Error('no code in the email');
	return match[1];
}

let setUps = 0;
/** Each test starts two hours after the previous one, so the hourly rate limits don't carry over. */
function setUp() {
	setUps += 1;
	const clock = new FakeClock(new Date(Date.UTC(2026, 8, 1) + setUps * 2 * 60 * 60_000));
	const mail = new FakeMail();
	const files = new FakeFileStore();
	const membership = createMembership({ db: database.db, mail, clock, files });
	return { clock, mail, files, membership };
}

async function openAccount(
	{ mail, membership }: ReturnType<typeof setUp>,
	email = newAddress(),
	publicName = newName()
) {
	await membership.requestCode({ email, ip: '192.0.2.50' });
	const result = await membership.signIn({
		email,
		code: codeIn(mail.sent.at(-1)!.text),
		publicName
	});
	if (!result.ok) throw new Error(`could not sign in: ${result.reason}`);
	const member = await membership.memberForSession(result.session.token);
	return { email, publicName, token: result.session.token, member: member! };
}

describe('closing an account', () => {
	it('signs the Member out everywhere and forgets their Public Name at once', async () => {
		const context = setUp();
		const { membership } = context;
		const account = await openAccount(context);

		await membership.closeAccount(account.member.id);

		expect(await membership.memberForSession(account.token)).toBeNull();
		expect(await membership.publicNameOf(account.member.id)).toBeNull();
		expect(await membership.accountExists(account.member.id)).toBe(false);
		expect(await createPublicNames(database.db).publicNamesOf([account.member.id])).toEqual(
			new Map()
		);
	});

	it('erases a code the Member had asked for and not used', async () => {
		const context = setUp();
		const { mail, membership } = context;
		const account = await openAccount(context);
		await membership.requestCode({ email: account.email, ip: '192.0.2.50' });
		const unused = codeIn(mail.sent.at(-1)!.text);

		await membership.closeAccount(account.member.id);

		expect(
			await membership.signIn({ email: account.email, code: unused, publicName: newName() })
		).toEqual({ ok: false, reason: 'invalid-code' });
	});

	it('frees the Public Name, and the same address can open a new account', async () => {
		const context = setUp();
		const { membership } = context;
		const account = await openAccount(context);

		await membership.closeAccount(account.member.id);

		const again = await openAccount(context, account.email, newName());
		expect(again.member.id).not.toBe(account.member.id);
		const other = await openAccount(context, newAddress(), account.publicName);
		expect(other.member.publicName).toBe(account.publicName);
	});

	it("appends the account's identity to the erasure file", async () => {
		const context = setUp();
		const { clock, files, membership } = context;
		const account = await openAccount(context);

		await membership.closeAccount(account.member.id);

		const erasures = await createErasureFile({ db: database.db, files, clock }).entries();
		expect(erasures).toEqual([{ kind: 'account', id: account.member.id, at: clock.now() }]);
	});

	it("asks the email service to erase the address's logs", async () => {
		const context = setUp();
		const { mail, membership } = context;
		const account = await openAccount(context);

		await membership.closeAccount(account.member.id);

		expect(mail.erasedLogs).toEqual([account.email]);
	});

	it('says whether accounts are open, for the other contexts', async () => {
		const context = setUp();
		const open = await openAccount(context);
		const closed = await openAccount(context);
		await context.membership.closeAccount(closed.member.id);

		expect(
			await createOpenAccounts(database.db).openOf([open.member.id, closed.member.id])
		).toEqual(new Set([open.member.id]));
	});

	it('refuses to close an account that does not exist', async () => {
		const { membership } = setUp();

		expect(await membership.closeAccount('00000000-0000-4000-8000-00000000dead')).toEqual({
			ok: false,
			reason: 'not-found'
		});
	});
});

describe('finishing a closure later', () => {
	it('closes at once while the email service is down, and erases its logs on a later pass', async () => {
		const context = setUp();
		const { mail, membership } = context;
		const account = await openAccount(context);
		mail.failing = true;

		expect(await membership.closeAccount(account.member.id)).toEqual({ ok: true });
		expect(await membership.memberForSession(account.token)).toBeNull();
		await expect(membership.finishClosures()).rejects.toThrow();

		mail.failing = false;
		await membership.finishClosures();
		await membership.finishClosures();

		expect(mail.erasedLogs).toEqual([account.email]);
	});

	it('adds the identity to the erasure file on a later pass when the bucket was down', async () => {
		const context = setUp();
		const { clock, files, membership } = context;
		const account = await openAccount(context);
		files.failing = true;

		await membership.closeAccount(account.member.id);
		files.failing = false;
		await membership.finishClosures();

		const erasures = await createErasureFile({ db: database.db, files, clock }).entries();
		expect(erasures.map(({ kind, id }) => ({ kind, id }))).toEqual([
			{ kind: 'account', id: account.member.id }
		]);
	});

	it('stops keeping the address once the retry period is over', async () => {
		const context = setUp();
		const { clock, mail, membership } = context;
		const account = await openAccount(context);
		mail.failing = true;
		await membership.closeAccount(account.member.id);

		clock.advance(LOG_ERASURE_RETRY_MS - 1);
		await expect(membership.finishClosures()).rejects.toThrow();
		clock.advance(1);
		await expect(membership.finishClosures()).rejects.toThrow();

		mail.failing = false;
		await membership.finishClosures();
		expect(mail.erasedLogs).toEqual([]);
	});
});
