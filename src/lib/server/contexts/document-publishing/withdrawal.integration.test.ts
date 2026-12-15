import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createDocumentPublishing } from './index';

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
							subjects: [{ id: 'gii-calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 }]
						}
					]
				}
			]
		})
	);
	expect(loaded.ok).toBe(true);
});
afterAll(async () => await database?.stop());

const MEMBER = '00000000-0000-4000-8000-000000000001';
const SOMEONE_ELSE = '00000000-0000-4000-8000-000000000002';

function setUp() {
	const clock = new FakeClock('2026-03-01T10:00:00Z');
	const files = new FakeFileStore();
	const publishing = createDocumentPublishing({
		db: database.db,
		files,
		clock,
		catalogue: createAcademicCatalogue(database.db)
	});
	return { clock, files, publishing };
}

async function publishOne(publishing: ReturnType<typeof setUp>['publishing']): Promise<string> {
	const published = await publishing.publish({
		contributorId: MEMBER,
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

describe('a Contributor withdrawing their Document', () => {
	it('erases its details at once and stops its PDF from being opened', async () => {
		const { clock, publishing } = setUp();
		const id = await publishOne(publishing);
		clock.advance(60_000);

		expect(await publishing.withdraw({ documentId: id, contributorId: MEMBER })).toEqual({
			ok: true
		});

		expect(await publishing.document(id)).toEqual({
			state: 'withdrawn',
			id,
			withdrawnAt: new Date('2026-03-01T10:01:00Z')
		});
		expect(await publishing.openPdf(id)).toBeNull();
	});
});
