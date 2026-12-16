import { PDFDocument } from 'pdf-lib';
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
			state: 'published',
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

	it('removes the author and creator fields before storing the PDF', async () => {
		const { publishing } = setUp();
		const pdf = await makePdf({ author: 'Ana García López', creator: 'Ana García López' });
		const published = await publishing.publish(await request({ pdf }));
		if (!published.ok) throw new Error(published.reason);

		const stored = await bytesOf(await publishing.openPdf(published.documentId));
		const text = new TextDecoder('latin1').decode(stored);
		expect(text).not.toContain('Ana García');
		expect(text).not.toContain('Ana Garc');
		const reopened = await PDFDocument.load(stored, { updateMetadata: false });
		expect(reopened.getAuthor()).toBeUndefined();
		expect(reopened.getCreator()).toBeUndefined();
		expect(reopened.getPageCount()).toBe(1);
	});

	it('publishes the same PDF twice as two Documents', async () => {
		const { publishing } = setUp();
		const pdf = await makePdf();
		const first = await publishing.publish(await request({ pdf }));
		const second = await publishing.publish(await request({ pdf }));
		if (!first.ok || !second.ok) throw new Error('refused');

		expect(second.documentId).not.toBe(first.documentId);
		expect(await bytesOf(await publishing.openPdf(first.documentId))).toEqual(
			await bytesOf(await publishing.openPdf(second.documentId))
		);
	});

	it('gives no PDF for a Document that does not exist', async () => {
		const { publishing } = setUp();
		const missing = '00000000-0000-4000-8000-00000000dead';
		expect(await publishing.document(missing)).toBeNull();
		expect(await publishing.openPdf(missing)).toBeNull();
		expect(await publishing.openPdf('not-an-identity')).toBeNull();
	});

	it.each([
		['a blank title', { title: '   ' }, 'title-required'],
		['a title over 200 characters', { title: 'a'.repeat(201) }, 'title-too-long'],
		[
			'a description over 5000 characters',
			{ description: 'a'.repeat(5001) },
			'description-too-long'
		],
		['an unknown Document Type', { documentType: 'novel' }, 'unknown-document-type'],
		['an Academic Year that has not started', { academicYear: 2027 }, 'invalid-academic-year'],
		['an Academic Year before 2000', { academicYear: 1999 }, 'invalid-academic-year']
	] as const)('is refused with %s', async (_, overrides, reason) => {
		const { publishing, files } = setUp();
		expect(await publishing.publish(await request(overrides))).toEqual({ ok: false, reason });
		expect(files.files.size).toBe(0);
	});

	it('trims the title and description, and keeps a blank description as none', async () => {
		const { publishing } = setUp();
		const published = await publishing.publish(
			await request({ title: '  Formulario  ', description: '  ', documentType: 'formula-sheet' })
		);
		if (!published.ok) throw new Error(published.reason);
		expect(await publishing.document(published.documentId)).toMatchObject({
			title: 'Formulario',
			description: null,
			documentType: 'formula-sheet'
		});
	});
});
