import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAcademicCatalogue } from '../academic-catalogue';
import { createDiscovery } from '../discovery';
import { createPublicNames } from '../membership';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createDocumentListing, createDocumentPublishing, type PublishRequest } from './index';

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

async function bytesOf(stream: ReadableStream<Uint8Array> | null): Promise<Uint8Array> {
	if (!stream) throw new Error('no PDF');
	return new Uint8Array(await new Response(stream).arrayBuffer());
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

	it('lets the later correction win for a detail, and keeps the details it did not send', async () => {
		const { publishing } = setUp();
		const contributor = newMember();
		const by = { contributorId: contributor };
		const id = await publish(publishing, { contributorId: contributor });

		await publishing.correct(id, by, { title: 'Primero', academicYear: 2024 });
		await publishing.correct(id, by, { title: 'Segundo', documentType: 'exercises' });

		expect(await publishing.document(id)).toMatchObject({
			title: 'Segundo',
			academicYear: 2024,
			documentType: 'exercises'
		});
	});

	it('moves it to another Subject, clears its description, and trims what it sends', async () => {
		const { publishing } = setUp();
		const contributor = newMember();
		const id = await publish(publishing, { contributorId: contributor });

		expect(
			await publishing.correct(
				id,
				{ contributorId: contributor },
				{ subjectId: 'gii-algebra', description: '   ', title: '  Álgebra  ' }
			)
		).toEqual({ ok: true });

		expect(await publishing.document(id)).toMatchObject({
			subjectId: 'gii-algebra',
			description: null,
			title: 'Álgebra'
		});
	});

	it('never changes its PDF', async () => {
		const { publishing } = setUp();
		const contributor = newMember();
		const id = await publish(publishing, { contributorId: contributor });
		const before = await bytesOf(await publishing.openPdf(id));

		const correction = { title: 'Otro', pdf: await makePdf({ author: 'Otra persona' }) };
		expect(await publishing.correct(id, { contributorId: contributor }, correction)).toEqual({
			ok: true
		});

		expect(await bytesOf(await publishing.openPdf(id))).toEqual(before);
	});

	it.each([
		['a blank title', { title: ' ' }, 'title-required'],
		['a title over 200 characters', { title: 'a'.repeat(201) }, 'title-too-long'],
		[
			'a description over 5000 characters',
			{ description: 'a'.repeat(5001) },
			'description-too-long'
		],
		['an unknown Document Type', { documentType: 'novel' }, 'unknown-document-type'],
		['an Academic Year that has not started', { academicYear: 2027 }, 'invalid-academic-year'],
		['a Subject that does not exist', { subjectId: 'gii-alquimia' }, 'unknown-subject']
	] as const)('is refused with %s, and nothing changes', async (_, correction, reason) => {
		const { publishing } = setUp();
		const contributor = newMember();
		const id = await publish(publishing, { contributorId: contributor });
		const before = await publishing.document(id);

		expect(
			await publishing.correct(id, { contributorId: contributor }, { title: 'Otro', ...correction })
		).toEqual({ ok: false, reason });

		expect(await publishing.document(id)).toEqual(before);
	});
});

describe("correcting someone else's Document", () => {
	it('is refused, and nothing changes', async () => {
		const { publishing } = setUp();
		const id = await publish(publishing);
		const before = await publishing.document(id);

		expect(await publishing.correct(id, { contributorId: newMember() }, { title: 'Mío' })).toEqual({
			ok: false,
			reason: 'not-found'
		});
		expect(await publishing.correct(id, { contributorId: null }, { title: 'Mío' })).toEqual({
			ok: false,
			reason: 'no-member'
		});

		expect(await publishing.document(id)).toEqual(before);
	});

	it('is refused for a Document that does not exist', async () => {
		const { publishing } = setUp();
		const by = { contributorId: newMember() };
		for (const id of ['00000000-0000-4000-8000-00000000dead', 'not-an-identity'])
			expect(await publishing.correct(id, by, { title: 'Mío' })).toEqual({
				ok: false,
				reason: 'not-found'
			});
	});
});

describe("a Contributor's Documents", () => {
	it('are theirs only, newest first, as they are now', async () => {
		const { publishing, clock } = setUp();
		const contributor = newMember();
		const first = await publish(publishing, { contributorId: contributor, title: 'Primero' });
		clock.advance(60_000);
		const second = await publish(publishing, { contributorId: contributor, title: 'Segundo' });
		await publish(publishing, { title: 'De otra persona' });
		await publishing.correct(
			first,
			{ contributorId: contributor },
			{ title: 'Primero, corregido' }
		);

		const documents = await publishing.documentsOf(contributor);

		expect(documents.map((document) => [document.id, document.title])).toEqual([
			[second, 'Segundo'],
			[first, 'Primero, corregido']
		]);
	});
});

describe('a correction', () => {
	it('shows in Discovery after one pass', async () => {
		const { publishing } = setUp();
		const db = database.db;
		const discovery = createDiscovery({
			db,
			catalogue: createAcademicCatalogue(db),
			documents: createDocumentListing(db),
			members: createPublicNames(db)
		});
		const contributor = newMember();
		const id = await publish(publishing, { contributorId: contributor, title: 'Tema 1' });
		await discovery.runPass();

		await publishing.correct(
			id,
			{ contributorId: contributor },
			{ title: 'Tema 1, corregido', subjectId: 'gii-algebra', academicYear: 2024 }
		);
		await discovery.runPass();

		const titles = async (subjectId: string) =>
			(await discovery.subject(subjectId))?.documents
				.filter((document) => document.id === id)
				.map(({ title, academicYear }) => ({ title, academicYear }));
		expect(await titles('gii-calculo')).toEqual([]);
		expect(await titles('gii-algebra')).toEqual([
			{ title: 'Tema 1, corregido', academicYear: 2024 }
		]);
	});
});
