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
	const membership = createMembership({ db: database.db, mail, clock });
	const requested = await membership.requestCode({ email, ip: `198.51.100.${accounts}` });
	if (!requested.ok) throw new Error(requested.reason);
	const code = /\b(\d{6})\b/.exec(mail.sent[0].text)![1];
	const signedIn = await membership.signIn({ email, code, publicName: `Persona ${accounts}` });
	if (!signedIn.ok) throw new Error(signedIn.reason);
	const member = await membership.memberForSession(signedIn.session.token);
	return { id: member!.id, email };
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
	contributorId: string | null
): Promise<string> {
	const published = await publishing.publish({
		contributorId: contributorId ?? '00000000-0000-4000-8000-000000000000',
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
