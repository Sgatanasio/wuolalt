import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createDocumentPublishing, type PublishRequest } from './index';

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

let members = 0;
/** A new Member identity, so tests sharing the database don't see each other's Documents. */
function newMember(): string {
	members++;
	return `00000000-0000-4000-8000-${members.toString().padStart(12, '0')}`;
}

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

async function publish(
	publishing: ReturnType<typeof setUp>['publishing'],
	overrides: Partial<PublishRequest> = {}
): Promise<string> {
	const published = await publishing.publish({
		contributorId: newMember(),
		sharingDeclared: true,
		pdf: await makePdf(),
		title: 'Apuntes de Cálculo, tema 1',
		description: 'Límites y continuidad.',
		subjectId: 'gii-calculo',
		academicYear: 2025,
		documentType: 'notes',
		...overrides
	});
	if (!published.ok) throw new Error(published.reason);
	return published.documentId;
}

describe('a Contributor correcting their Document', () => {
	it('changes only the details sent', async () => {
		const { publishing } = setUp();
		const contributor = newMember();
		const id = await publish(publishing, { contributorId: contributor });

		expect(
			await publishing.correct(id, { contributorId: contributor }, { title: 'Cálculo, tema 1' })
		).toEqual({ ok: true });

		expect(await publishing.document(id)).toMatchObject({
			title: 'Cálculo, tema 1',
			description: 'Límites y continuidad.',
			subjectId: 'gii-calculo',
			academicYear: 2025,
			documentType: 'notes',
			contributorId: contributor
		});
	});
});
