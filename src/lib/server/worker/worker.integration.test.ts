import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeAlerts, FakeClock } from '../testing/fakes';
import { startTestDatabase, type TestDatabase } from '../testing/database';
import { createDatabase } from '../db';
import { createWorker } from '.';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import { createDocumentListing } from '../contexts/document-publishing';
import { createPublicNames } from '../contexts/membership';

describe('worker pass', () => {
	let database: TestDatabase;

	beforeAll(async () => {
		database = await startTestDatabase();
	});

	afterAll(async () => {
		await database?.stop();
	});

	it('finishes a pass without alerting when the database is up', async () => {
		const alerts = new FakeAlerts();
		const clock = new FakeClock('2026-03-01T10:00:00Z');
		const worker = createWorker({ db: database.db, clock, alerts });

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
		const worker = createWorker({ db: unreachable, clock: new FakeClock(), alerts });

		const pass = await worker.runPass();

		expect(pass.ok).toBe(false);
		expect(alerts.raised).toEqual(['worker-pass-failed']);
		await unreachable.$disconnect();
	});
});
