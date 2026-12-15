import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeAlerts, FakeClock, FakeFileStore, FakeMail } from '../testing/fakes';
import { makePdf } from '../testing/pdfs';
import { startTestDatabase, type TestDatabase } from '../testing/database';
import { createDatabase } from '../db';
import { createWorker } from '.';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import { createDocumentListing, createDocumentPublishing } from '../contexts/document-publishing';
import { createMembership, createPublicNames } from '../contexts/membership';

let database: TestDatabase;

async function loadCalculo() {
	const catalogue = createAcademicCatalogue(database.db);
	await catalogue.load(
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
							subjects: [{ id: 'gii-calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 }]
						}
					]
				}
			]
		})
	);
	return catalogue;
}

let accounts = 0;
/** Opens an account through Membership, since the pass clears Contributors with no account. */
async function openAccount(membership: ReturnType<typeof createMembership>, mail: FakeMail) {
	accounts += 1;
	const email = `miembro-${accounts}-${Date.now()}@uco.es`;
	const publicName = `Miembro ${accounts} ${Date.now()}`;
	await membership.requestCode({ email, ip: `192.0.2.${accounts}` });
	const code = /\b(\d{6})\b/.exec(mail.sent.at(-1)!.text)![1];
	const signedIn = await membership.signIn({ email, code, publicName });
	if (!signedIn.ok) throw new Error(signedIn.reason);
	const member = (await membership.memberForSession(signedIn.session.token))!;
	return { member, email, publicName };
}

describe('worker pass', () => {
	beforeAll(async () => {
		database = await startTestDatabase();
	});

	afterAll(async () => {
		await database?.stop();
	});

	it('finishes a pass without alerting when the database is up', async () => {
		const alerts = new FakeAlerts();
		const clock = new FakeClock('2026-03-01T10:00:00Z');
		const worker = createWorker({
			db: database.db,
			files: new FakeFileStore(),
			mail: new FakeMail(),
			clock,
			alerts
		});

		const pass = await worker.runPass();

		expect(pass).toEqual({ ok: true, finishedAt: new Date('2026-03-01T10:00:00Z') });
		expect(alerts.raised).toEqual([]);
	});

	it("brings Discovery's copy of the catalogue in line", async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(
			JSON.stringify({
				universities: [{ id: 'uco', name: 'Universidad de Córdoba', degrees: [] }]
			})
		);
		const worker = createWorker({
			db: database.db,
			files: new FakeFileStore(),
			mail: new FakeMail(),
			clock: new FakeClock(),
			alerts: new FakeAlerts()
		});

		await worker.runPass();

		const discovery = createDiscovery({
			db: database.db,
			catalogue,
			documents: createDocumentListing(database.db),
			members: createPublicNames(database.db)
		});
		expect(await discovery.universities()).toEqual([{ id: 'uco', name: 'Universidad de Córdoba' }]);
	});

	it('raises an alert with no content when the database is unreachable', async () => {
		const alerts = new FakeAlerts();
		const unreachable = createDatabase('postgresql://wuolalt:wuolalt@127.0.0.1:1/wuolalt');
		const worker = createWorker({
			db: unreachable,
			files: new FakeFileStore(),
			mail: new FakeMail(),
			clock: new FakeClock(),
			alerts
		});

		const pass = await worker.runPass();

		expect(pass.ok).toBe(false);
		expect(alerts.raised).toEqual(['worker-pass-failed']);
		await unreachable.$disconnect();
	});

	it('withdraws for good: the Document leaves Discovery and its unfinished erasure is finished', async () => {
		const catalogue = await loadCalculo();
		const clock = new FakeClock('2026-03-01T10:00:00Z');
		const files = new FakeFileStore();
		const alerts = new FakeAlerts();
		const publishing = createDocumentPublishing({ db: database.db, files, clock, catalogue });
		const mail = new FakeMail();
		const worker = createWorker({ db: database.db, files, mail, clock, alerts });
		const membership = createMembership({ db: database.db, mail, clock, files });
		const contributorId = (await openAccount(membership, mail)).member.id;
		const published = await publishing.publish({
			contributorId,
			sharingDeclared: true,
			pdf: await makePdf(),
			title: 'Apuntes',
			description: '',
			subjectId: 'gii-calculo',
			academicYear: 2025,
			documentType: 'notes'
		});
		if (!published.ok) throw new Error(published.reason);
		await worker.runPass();
		const discovery = createDiscovery({
			db: database.db,
			catalogue,
			documents: createDocumentListing(database.db),
			members: createPublicNames(database.db)
		});
		expect((await discovery.subject('gii-calculo'))?.documents).toHaveLength(1);

		// The bucket is down as it is withdrawn, so the PDF is left for the worker.
		files.failing = true;
		await publishing.withdraw({ documentId: published.documentId, contributorId });
		files.failing = false;
		await worker.runPass();

		expect((await discovery.subject('gii-calculo'))?.documents).toEqual([]);
		expect(files.files.has(`documents/${published.documentId}.pdf`)).toBe(false);
		expect(alerts.raised).toEqual([]);
	});

	it('raises an alert with no content when an erasure can not be finished', async () => {
		const alerts = new FakeAlerts();
		const files = new FakeFileStore();
		const worker = createWorker({
			db: database.db,
			files,
			mail: new FakeMail(),
			clock: new FakeClock(),
			alerts
		});
		const publishing = createDocumentPublishing({
			db: database.db,
			files,
			clock: new FakeClock(),
			catalogue: await loadCalculo()
		});
		const contributorId = '00000000-0000-4000-8000-000000000002';
		const published = await publishing.publish({
			contributorId,
			sharingDeclared: true,
			pdf: await makePdf(),
			title: 'Apuntes',
			description: '',
			subjectId: 'gii-calculo',
			academicYear: 2025,
			documentType: 'notes'
		});
		if (!published.ok) throw new Error(published.reason);
		files.failing = true;
		await publishing.withdraw({ documentId: published.documentId, contributorId });

		const pass = await worker.runPass();

		expect(pass.ok).toBe(false);
		expect(alerts.raised).toEqual(['worker-pass-failed']);
	});

	describe('closing an account', () => {
		async function setUpClosing() {
			const catalogue = await loadCalculo();
			const clock = new FakeClock('2026-03-05T10:00:00Z');
			const files = new FakeFileStore();
			const mail = new FakeMail();
			const alerts = new FakeAlerts();
			const db = database.db;
			const membership = createMembership({ db, mail, clock, files });
			const publishing = createDocumentPublishing({ db, files, clock, catalogue });
			const worker = createWorker({ db, files, mail, clock, alerts });
			const discovery = createDiscovery({
				db,
				catalogue,
				documents: createDocumentListing(db),
				members: createPublicNames(db)
			});
			const { member, email, publicName } = await openAccount(membership, mail);
			const publish = async (title: string) => {
				const published = await publishing.publish({
					contributorId: member.id,
					sharingDeclared: true,
					pdf: await makePdf(),
					title,
					description: '',
					subjectId: 'gii-calculo',
					academicYear: 2025,
					documentType: 'notes'
				});
				if (!published.ok) throw new Error(published.reason);
				return published.documentId;
			};
			return {
				clock,
				files,
				mail,
				alerts,
				membership,
				publishing,
				worker,
				discovery,
				member,
				publicName,
				email,
				publish
			};
		}

		it("leaves the Contributor's Documents Published with no Contributor, in Publishing and in Discovery", async () => {
			const { membership, publishing, worker, discovery, member, publicName, publish, alerts } =
				await setUpClosing();
			const documentId = await publish(`Se queda ${Date.now()}`);
			await worker.runPass();
			const listed = async () =>
				(await discovery.subject('gii-calculo'))?.documents.find((d) => d.id === documentId);
			expect((await listed())?.contributor).toBe(publicName);

			await membership.closeAccount(member.id);
			// At once, the Document's own page has no Public Name to show.
			const before = await publishing.document(documentId);
			expect(before?.state === 'published' && before.contributorId).toBe(member.id);
			expect(await membership.publicNameOf(member.id)).toBeNull();

			await worker.runPass();

			const after = await publishing.document(documentId);
			expect(after).toMatchObject({ state: 'published', contributorId: null });
			expect(await publishing.documentsOf(member.id)).toEqual([]);
			expect((await listed())?.contributor).toBeNull();
			expect(alerts.raised).toEqual([]);
		});

		it('leaves a Document Published at the moment of closing Published with no Contributor', async () => {
			const { membership, publishing, worker, member, publish } = await setUpClosing();
			await membership.closeAccount(member.id);
			// The Member was signed in as they started publishing, and it finishes after the closing.
			const documentId = await publish(`A la vez ${Date.now()}`);

			await worker.runPass();

			expect(await publishing.document(documentId)).toMatchObject({
				state: 'published',
				contributorId: null
			});
		});

		it("retries erasing the address's logs from the pass when the email service was down", async () => {
			const { membership, worker, mail, alerts, member, email } = await setUpClosing();
			mail.failing = true;
			await membership.closeAccount(member.id);

			expect((await worker.runPass()).ok).toBe(false);
			expect(alerts.raised).toEqual(['worker-pass-failed']);

			mail.failing = false;
			expect((await worker.runPass()).ok).toBe(true);
			expect(mail.erasedLogs).toEqual([email]);
		});
	});
});
