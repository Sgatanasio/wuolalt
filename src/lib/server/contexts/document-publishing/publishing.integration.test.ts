import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore } from '../../testing/fakes';
import { encryptedPdf, makePdf } from '../../testing/pdfs';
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

async function request(overrides: Partial<PublishRequest> = {}): Promise<PublishRequest> {
	return {
		contributorId: MEMBER,
		sharingDeclared: true,
		pdf: await makePdf(),
		title: 'Apuntes de Cálculo, tema 1',
		description: 'Límites y continuidad.',
		subjectId: 'gii-calculo',
		academicYear: 2025,
		documentType: 'notes',
		...overrides
	};
}

async function bytesOf(stream: ReadableStream<Uint8Array> | null): Promise<Uint8Array> {
	if (!stream) throw new Error('no PDF');
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

describe('publishing a Document', () => {
	it('makes it Published with its details, and its PDF can be opened', async () => {
		const { publishing } = setUp();
		const published = await publishing.publish(await request());
		if (!published.ok) throw new Error(published.reason);

		expect(await publishing.document(published.documentId)).toEqual({
			id: published.documentId,
			title: 'Apuntes de Cálculo, tema 1',
			description: 'Límites y continuidad.',
			subjectId: 'gii-calculo',
			academicYear: 2025,
			documentType: 'notes',
			contributorId: MEMBER,
			publishedAt: new Date('2026-03-01T10:00:00Z')
		});
		const pdf = await bytesOf(await publishing.openPdf(published.documentId));
		expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
	});

	it.each([
		['without the sharing declaration', { sharingDeclared: false }, 'no-sharing-declaration'],
		['without a Member', { contributorId: null }, 'no-member'],
		['with a Subject that does not exist', { subjectId: 'gii-alquimia' }, 'unknown-subject']
	] as const)('is refused %s, and nothing is stored', async (_, overrides, reason) => {
		const { publishing, files } = setUp();
		expect(await publishing.publish(await request(overrides))).toEqual({ ok: false, reason });
		expect(files.files.size).toBe(0);
	});

	it.each([
		['that is not a PDF', () => new TextEncoder().encode('Apuntes en texto plano'), 'not-a-pdf'],
		[
			'that only starts like a PDF',
			() => new TextEncoder().encode('%PDF-1.7\nnada más'),
			'not-a-pdf'
		],
		['that is encrypted', encryptedPdf, 'encrypted'],
		[
			'over 50 MB',
			async () => {
				const pdf = await makePdf();
				const large = new Uint8Array(50 * 1024 * 1024 + 1);
				large.set(pdf);
				return large;
			},
			'too-large'
		]
	] as const)('refuses a file %s, and nothing is stored', async (_, file, reason) => {
		const { publishing, files } = setUp();
		expect(await publishing.publish(await request({ pdf: await file() }))).toEqual({
			ok: false,
			reason
		});
		expect(files.files.size).toBe(0);
	});
});
