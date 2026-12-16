import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { createMemberDirectory, createMembership } from '../membership';
import { createWorker } from '../../worker';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeAlerts, FakeClock, FakeFileStore, FakeMail } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createAdministration, createDocumentPublishing } from './index';

let database: TestDatabase;
beforeAll(async () => {
	database = await startTestDatabase();
	const loaded = await createAcademicCatalogue(database.db).load(
		JSON.stringify({
			universities: [
				{
					id: 'uco',
					name: 'Universidad de Córdoba',
					degrees: [
						{
							id: 'gii',
							code: '0611',
							name: 'Grado en Ingeniería Informática',
							subjects: [
								{ id: 'gii-calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 },
								{ id: 'gii-algebra', code: '101402', name: 'Álgebra Lineal', yearOfStudy: 1 }
							]
						}
					]
				}
			]
		})
	);
	expect(loaded.ok).toBe(true);
});
afterAll(async () => await database?.stop());

const HOUR = 60 * 60_000;

let accounts = 0;
/** Opens an account through Membership, with a new address and Public Name. */
async function openAccount(clock: FakeClock): Promise<{ id: string; email: string }> {
	accounts += 1;
	const email = `admin-test-${accounts}@uco.es`;
	const mail = new FakeMail();
	const membership = createMembership({ db: database.db, mail, clock, files: new FakeFileStore() });
	const requested = await membership.requestCode({ email, ip: `198.51.100.${accounts}` });
	if (!requested.ok) throw new Error(requested.reason);
	const code = /\b(\d{6})\b/.exec(mail.sent[0].text)![1];
	const signedIn = await membership.signIn({ email, code, publicName: `Persona ${accounts}` });
	if (!signedIn.ok) throw new Error(signedIn.reason);
	const member = await membership.memberForSession(signedIn.session.token);
	return { id: member!.id, email };
}

/** Closes the account through Membership. */
async function closeAccount(memberId: string): Promise<void> {
	const membership = createMembership({
		db: database.db,
		mail: new FakeMail(),
		clock: new FakeClock(),
		files: new FakeFileStore()
	});
	expect(await membership.closeAccount(memberId)).toEqual({ ok: true });
}

async function appointedAdministrator(clock: FakeClock): Promise<string> {
	const { id, email } = await openAccount(clock);
	expect(await createMemberDirectory(database.db).appointAdministrator(email)).toBe(true);
	return id;
}

function setUp() {
	const clock = new FakeClock('2026-03-01T10:00:00Z');
	const files = new FakeFileStore();
	const mail = new FakeMail();
	const catalogue = createAcademicCatalogue(database.db);
	const publishing = createDocumentPublishing({ db: database.db, files, clock, catalogue });
	const administration = createAdministration({
		db: database.db,
		files,
		clock,
		catalogue,
		members: createMemberDirectory(database.db)
	});
	const worker = createWorker({ db: database.db, files, clock, alerts: new FakeAlerts(), mail });
	return { clock, files, mail, publishing, administration, worker };
}

async function publish(
	publishing: ReturnType<typeof setUp>['publishing'],
	contributorId: string
): Promise<string> {
	const published = await publishing.publish({
		contributorId,
		sharingDeclared: true,
		pdf: await makePdf(),
		title: 'Apuntes de Cálculo, tema 1',
		description: 'Límites y continuidad.',
		subjectId: 'gii-calculo',
		academicYear: 2025,
		documentType: 'notes'
	});
	if (!published.ok) throw new Error(published.reason);
	return published.documentId;
}

describe('an Administrator withdrawing a Document', () => {
	it("withdraws another Member's Document, and the Contributor is sent its title and the reason", async () => {
		const { clock, files, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);

		const result = await administration.withdraw({
			administratorId,
			documentId: id,
			reason: 'Infringe derechos de autor.'
		});

		expect(result).toEqual({ ok: true });
		expect(await publishing.document(id)).toMatchObject({ state: 'withdrawn' });
		expect(files.files.has(`documents/${id}.pdf`)).toBe(false);
		expect(mail.sent).toEqual([]);

		await worker.runPass();

		expect(mail.sent).toHaveLength(1);
		expect(mail.sent[0].to).toBe(contributor.email);
		expect(mail.sent[0].text).toContain('Apuntes de Cálculo, tema 1');
		expect(mail.sent[0].text).toContain('Infringe derechos de autor.');
	});
});

describe('someone who is not an Administrator', () => {
	it('is refused, and the Document stays as it was', async () => {
		const { clock, publishing, administration, worker, mail } = setUp();
		const member = await openAccount(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);

		expect(
			await administration.withdraw({ administratorId: member.id, documentId: id, reason: 'No.' })
		).toEqual({ ok: false, reason: 'not-administrator' });
		expect(
			await administration.correct({
				administratorId: member.id,
				documentId: id,
				classification: { subjectId: 'gii-algebra' }
			})
		).toEqual({ ok: false, reason: 'not-administrator' });
		expect(
			await administration.withdraw({
				administratorId: 'not-an-identity',
				documentId: id,
				reason: 'No.'
			})
		).toEqual({ ok: false, reason: 'not-administrator' });

		expect(await publishing.document(id)).toMatchObject({
			state: 'published',
			subjectId: 'gii-calculo'
		});
		await worker.runPass();
		expect(mail.sent).toEqual([]);
	});
});

describe('a message to a Contributor', () => {
	it('never holds up the action: while mail fails the withdrawal stands, and the message is sent once mail is back', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);
		mail.failing = true;

		expect(
			await administration.withdraw({
				administratorId,
				documentId: id,
				reason: 'Datos personales.'
			})
		).toEqual({ ok: true });
		await worker.runPass();
		expect(await publishing.document(id)).toMatchObject({ state: 'withdrawn' });

		mail.failing = false;
		clock.advance(HOUR);
		await worker.runPass();
		await worker.runPass();

		expect(mail.sent.map((message) => message.to)).toEqual([contributor.email]);
	});

	it('is dropped if it could not be sent within 24 hours', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);
		mail.failing = true;
		await administration.withdraw({ administratorId, documentId: id, reason: 'Duplicado.' });
		await worker.runPass();

		clock.advance(24 * HOUR);
		mail.failing = false;
		await worker.runPass();

		expect(mail.sent).toEqual([]);
	});

	it('is still sent just before 24 hours', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);
		mail.failing = true;
		await administration.withdraw({ administratorId, documentId: id, reason: 'Duplicado.' });

		clock.advance(24 * HOUR - 60_000);
		mail.failing = false;
		await worker.runPass();

		expect(mail.sent.map((message) => message.to)).toEqual([contributor.email]);
	});

	it('is not sent once the account has closed', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);
		await administration.withdraw({ administratorId, documentId: id, reason: 'Duplicado.' });

		await closeAccount(contributor.id);
		await worker.runPass();

		expect(mail.sent).toEqual([]);
	});
});

describe('an Administrator correcting a classification', () => {
	it('changes only what was sent, and the Contributor is sent the title and what changed', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);

		expect(
			await administration.correct({
				administratorId,
				documentId: id,
				classification: { subjectId: 'gii-algebra', documentType: 'exercises' }
			})
		).toEqual({ ok: true });

		expect(await publishing.document(id)).toMatchObject({
			title: 'Apuntes de Cálculo, tema 1',
			subjectId: 'gii-algebra',
			academicYear: 2025,
			documentType: 'exercises',
			contributorId: contributor.id
		});
		await worker.runPass();
		expect(mail.sent).toHaveLength(1);
		expect(mail.sent[0].to).toBe(contributor.email);
		expect(mail.sent[0].text).toContain('Apuntes de Cálculo, tema 1');
		expect(mail.sent[0].text).toContain('Álgebra Lineal');
		expect(mail.sent[0].text).toContain('Ejercicios');
		expect(mail.sent[0].text).not.toContain('2025');
	});

	it('refuses a Subject that does not exist and a Withdrawn Document', async () => {
		const { clock, publishing, administration } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);

		expect(
			await administration.correct({
				administratorId,
				documentId: id,
				classification: { subjectId: 'no-existe' }
			})
		).toEqual({ ok: false, reason: 'unknown-subject' });

		await publishing.withdraw({ documentId: id, contributorId: contributor.id });
		expect(
			await administration.correct({
				administratorId,
				documentId: id,
				classification: { academicYear: 2024 }
			})
		).toEqual({ ok: false, reason: 'not-found' });
	});
});

describe('a Document with no Contributor', () => {
	it('can be corrected and withdrawn by an Administrator, and no message is sent', async () => {
		const { clock, mail, publishing, administration, worker } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const corrected = await publish(publishing, contributor.id);
		const withdrawn = await publish(publishing, contributor.id);
		await closeAccount(contributor.id);
		await worker.runPass();

		expect(
			await administration.correct({
				administratorId,
				documentId: corrected,
				classification: { academicYear: 2024 }
			})
		).toEqual({ ok: true });
		expect(
			await administration.withdraw({ administratorId, documentId: withdrawn, reason: 'Spam.' })
		).toEqual({ ok: true });
		await worker.runPass();

		expect(await publishing.document(corrected)).toMatchObject({ academicYear: 2024 });
		expect(await publishing.document(withdrawn)).toMatchObject({ state: 'withdrawn' });
		expect(mail.sent).toEqual([]);
	});
});

describe('the reason for a withdrawal', () => {
	it('is seen only by Administrators', async () => {
		const { clock, publishing, administration } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const contributor = await openAccount(clock);
		const id = await publish(publishing, contributor.id);
		await administration.withdraw({ administratorId, documentId: id, reason: 'Plagio.' });

		expect(await administration.withdrawalReason(administratorId, id)).toBe('Plagio.');
		expect(await administration.withdrawalReason(contributor.id, id)).toBeNull();
		expect(await publishing.document(id)).not.toHaveProperty('reason');
		expect(JSON.stringify(await publishing.document(id))).not.toContain('Plagio');
	});

	it('is required', async () => {
		const { clock, publishing, administration } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const id = await publish(publishing, (await openAccount(clock)).id);

		expect(
			await administration.withdraw({ administratorId, documentId: id, reason: '  ' })
		).toEqual({ ok: false, reason: 'reason-required' });
		expect(await publishing.document(id)).toMatchObject({ state: 'published' });
	});

	it('is refused, not cut short, when longer than 2000 characters', async () => {
		const { clock, publishing, administration } = setUp();
		const administratorId = await appointedAdministrator(clock);
		const id = await publish(publishing, (await openAccount(clock)).id);

		expect(
			await administration.withdraw({ administratorId, documentId: id, reason: 'a'.repeat(2001) })
		).toEqual({ ok: false, reason: 'reason-too-long' });
		expect(await publishing.document(id)).toMatchObject({ state: 'published' });

		const longest = 'a'.repeat(2000);
		expect(
			await administration.withdraw({ administratorId, documentId: id, reason: longest })
		).toEqual({ ok: true });
		expect(await administration.withdrawalReason(administratorId, id)).toBe(longest);
	});
});
