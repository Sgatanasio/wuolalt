import { afterAll, beforeAll, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore, FakeMail } from '../../testing/fakes';
import { createMemberDirectory, createMembership } from './index';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

let accounts = 0;
/** Opens an account through Membership, with a new address and Public Name. */
async function openAccount(): Promise<{ id: string; email: string }> {
	accounts += 1;
	const email = `directory-test-${accounts}@uco.es`;
	const mail = new FakeMail();
	const membership = createMembership({
		db: database.db,
		mail,
		clock: new FakeClock('2026-03-01T10:00:00Z'),
		files: new FakeFileStore()
	});
	const requested = await membership.requestCode({ email, ip: `198.51.100.${accounts}` });
	if (!requested.ok) throw new Error(requested.reason);
	const code = /\b(\d{6})\b/.exec(mail.sent[0].text)![1];
	const signedIn = await membership.signIn({ email, code, publicName: `Directorio ${accounts}` });
	if (!signedIn.ok) throw new Error(signedIn.reason);
	const member = await membership.memberForSession(signedIn.session.token);
	return { id: member!.id, email };
}

it('appoints an Administrator by address, and revokes them the same way', async () => {
	const directory = createMemberDirectory(database.db);
	const { id, email } = await openAccount();
	expect(await directory.isAdministrator(id)).toBe(false);

	expect(await directory.appointAdministrator(email)).toBe(true);
	expect(await directory.isAdministrator(id)).toBe(true);

	expect(await directory.revokeAdministrator(` ${email.toUpperCase()} `)).toBe(true);
	expect(await directory.isAdministrator(id)).toBe(false);
});

it('revokes only the Member with that address', async () => {
	const directory = createMemberDirectory(database.db);
	const kept = await openAccount();
	const revoked = await openAccount();
	await directory.appointAdministrator(kept.email);
	await directory.appointAdministrator(revoked.email);

	await directory.revokeAdministrator(revoked.email);

	expect(await directory.isAdministrator(kept.id)).toBe(true);
	expect(await directory.isAdministrator(revoked.id)).toBe(false);
});

it('changes nothing when no open account has the address', async () => {
	expect(await createMemberDirectory(database.db).revokeAdministrator('nadie@uco.es')).toBe(false);
});
