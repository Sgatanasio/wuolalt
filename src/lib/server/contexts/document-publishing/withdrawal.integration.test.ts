import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createErasureFile } from '../../erasure';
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

	it('erases its PDF from the file store', async () => {
		const { files, publishing } = setUp();
		const id = await publishOne(publishing);
		expect(files.files.has(`documents/${id}.pdf`)).toBe(true);

		await publishing.withdraw({ documentId: id, contributorId: MEMBER });

		expect(files.files.has(`documents/${id}.pdf`)).toBe(false);
	});

	it("appends the Document's identity alone to the erasure file", async () => {
		const { clock, files, publishing } = setUp();
		const id = await publishOne(publishing);
		clock.advance(60_000);

		await publishing.withdraw({ documentId: id, contributorId: MEMBER });

		const erasures = createErasureFile({ db: database.db, files, clock });
		expect(await erasures.entries()).toEqual([
			{ kind: 'document', id, at: new Date('2026-03-01T10:01:00Z') }
		]);
	});

	it('takes effect at once even when the file store is down, and the PDF is erased later', async () => {
		const { clock, files, publishing } = setUp();
		const id = await publishOne(publishing);
		files.failing = true;

		await expect(publishing.withdraw({ documentId: id, contributorId: MEMBER })).resolves.toEqual({
			ok: true
		});
		expect(await publishing.document(id)).toMatchObject({ state: 'withdrawn' });
		expect(files.files.has(`documents/${id}.pdf`)).toBe(true);

		files.failing = false;
		clock.advance(60_000);
		await publishing.finishErasures();

		expect(files.files.has(`documents/${id}.pdf`)).toBe(false);
		const erasures = createErasureFile({ db: database.db, files, clock });
		expect(await erasures.entries()).toEqual([
			{ kind: 'document', id, at: new Date('2026-03-01T10:01:00Z') }
		]);
	});

	it('is refused to anyone but its Contributor, and leaves the Document Published', async () => {
		const { publishing } = setUp();
		const id = await publishOne(publishing);

		expect(await publishing.withdraw({ documentId: id, contributorId: SOMEONE_ELSE })).toEqual({
			ok: false,
			reason: 'not-contributor'
		});
		expect(await publishing.document(id)).toMatchObject({ state: 'published' });
		expect(await publishing.openPdf(id)).not.toBeNull();
	});

	it('is refused for a Document that does not exist', async () => {
		const { publishing } = setUp();
		for (const documentId of ['00000000-0000-4000-8000-00000000ffff', 'not-an-identity'])
			expect(await publishing.withdraw({ documentId, contributorId: MEMBER })).toEqual({
				ok: false,
				reason: 'not-found'
			});
	});
});

describe('a Withdrawn Document', () => {
	it('can not be withdrawn again', async () => {
		const { clock, publishing } = setUp();
		const id = await publishOne(publishing);
		await publishing.withdraw({ documentId: id, contributorId: MEMBER });
		clock.advance(60_000);

		expect(await publishing.withdraw({ documentId: id, contributorId: MEMBER })).toEqual({
			ok: false,
			reason: 'already-withdrawn'
		});
		expect(await publishing.document(id)).toMatchObject({
			withdrawnAt: new Date('2026-03-01T10:00:00Z')
		});
	});

	it('refuses a correction that arrives after the withdrawal, and stays Withdrawn', async () => {
		const { publishing } = setUp();
		const id = await publishOne(publishing);
		await publishing.withdraw({ documentId: id, contributorId: MEMBER });

		expect(await publishing.correct(id, { contributorId: MEMBER }, { title: 'Vuelve' })).toEqual({
			ok: false,
			reason: 'not-found'
		});
		expect(await publishing.document(id)).toMatchObject({ state: 'withdrawn' });
		expect(await publishing.publishedDocuments()).not.toContainEqual(
			expect.objectContaining({ id })
		);
		expect(await publishing.documentsOf(MEMBER)).not.toContainEqual(
			expect.objectContaining({ id })
		);
	});

	it('wins over a correction made at the same moment', async () => {
		const { publishing } = setUp();
		const id = await publishOne(publishing);

		const [withdrawn] = await Promise.all([
			publishing.withdraw({ documentId: id, contributorId: MEMBER }),
			publishing.correct(id, { contributorId: MEMBER }, { title: 'A la vez' })
		]);

		expect(withdrawn).toEqual({ ok: true });
		expect(await publishing.document(id)).toEqual({
			state: 'withdrawn',
			id,
			withdrawnAt: new Date('2026-03-01T10:00:00Z')
		});
	});
});
