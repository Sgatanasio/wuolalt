import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeAlerts, FakeClock, FakeFileStore, FakeMail } from '../testing/fakes';
import { makePdf } from '../testing/pdfs';
import { startTestDatabase, type TestDatabase } from '../testing/database';
import { createDatabase } from '../db';
import { createWorker } from '.';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import { createDocumentListing, createDocumentPublishing } from '../contexts/document-publishing';
import { createPublicNames } from '../contexts/membership';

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
			clock,
			alerts,
			mail: new FakeMail()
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
			clock: new FakeClock(),
			alerts: new FakeAlerts(),
			mail: new FakeMail()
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
			clock: new FakeClock(),
			alerts,
			mail: new FakeMail()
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
		const worker = createWorker({ db: database.db, files, clock, alerts, mail: new FakeMail() });
		const contributorId = '00000000-0000-4000-8000-000000000001';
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
			clock: new FakeClock(),
			alerts,
			mail: new FakeMail()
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
});
