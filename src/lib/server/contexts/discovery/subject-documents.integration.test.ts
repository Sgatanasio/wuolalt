import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { FakeClock, FakeFileStore, FakeMail } from '../../testing/fakes';
import { makePdf } from '../../testing/pdfs';
import { createAcademicCatalogue } from '../academic-catalogue';
import { createDocumentListing, createDocumentPublishing } from '../document-publishing';
import { createMembership, createPublicNames } from '../membership';
import { createDiscovery } from '.';

let database: TestDatabase;
beforeAll(async () => {
	database = await startTestDatabase();
	await createAcademicCatalogue(database.db).load(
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
								{ id: 'calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 },
								{ id: 'algebra', code: '101402', name: 'Álgebra Lineal', yearOfStudy: 1 },
								{ id: 'datos', code: '101410', name: 'Estructuras de Datos', yearOfStudy: 2 },
								{ id: 'redes', code: '101420', name: 'Redes', yearOfStudy: 3 }
							]
						}
					]
				}
			]
		})
	);
});
afterAll(async () => await database?.stop());

function build(clock = new FakeClock('2026-06-01T10:00:00Z')) {
	const db = database.db;
	const catalogue = createAcademicCatalogue(db);
	const mail = new FakeMail();
	return {
		clock,
		mail,
		membership: createMembership({ db, mail, clock, files: new FakeFileStore() }),
		publishing: createDocumentPublishing({ db, files: new FakeFileStore(), clock, catalogue }),
		discovery: createDiscovery({
			db,
			catalogue,
			documents: createDocumentListing(db),
			members: createPublicNames(db)
		})
	};
}

let accounts = 0;
/** Opens an account through Membership and gives its identity. */
async function openAccount(publicName: string): Promise<string> {
	const { mail, membership } = build();
	accounts += 1;
	const email = `m${accounts}x${Date.now()}@uco.es`;
	await membership.requestCode({ email, ip: `192.0.2.${accounts}` });
	const code = /\b(\d{6})\b/.exec(mail.sent[0].text)![1];
	const signedIn = await membership.signIn({ email, code, publicName });
	if (!signedIn.ok) throw new Error(signedIn.reason);
	const member = await membership.memberForSession(signedIn.session.token);
	return member!.id;
}

async function publish(
	publishing: ReturnType<typeof build>['publishing'],
	contributorId: string,
	details: { title: string; subjectId: string; academicYear: number; documentType?: string }
): Promise<string> {
	const result = await publishing.publish({
		contributorId,
		sharingDeclared: true,
		pdf: await makePdf(),
		description: '',
		documentType: 'notes',
		...details
	});
	if (!result.ok) throw new Error(result.reason);
	return result.documentId;
}

describe("a Subject's Documents", () => {
	it("lists a newly Published Document after one pass, with its Contributor's Public Name", async () => {
		const { publishing, discovery } = build();
		await discovery.runPass();
		const name = `Ana ${Date.now()}`;
		const ana = await openAccount(name);
		const id = await publish(publishing, ana, {
			title: 'Apuntes de Cálculo',
			subjectId: 'calculo',
			academicYear: 2025,
			documentType: 'solved-exam'
		});
		expect((await discovery.subject('calculo'))?.documents).toEqual([]);

		await discovery.runPass();

		expect((await discovery.subject('calculo'))?.documents).toEqual([
			{
				id,
				title: 'Apuntes de Cálculo',
				documentType: 'solved-exam',
				academicYear: 2025,
				contributor: name
			}
		]);
	});

	it('orders them by Academic Year, newest first, then by most recently Published', async () => {
		const clock = new FakeClock('2026-06-01T10:00:00Z');
		const { publishing, discovery } = build(clock);
		const ana = await openAccount(`Ana ${Date.now()}`);
		const titled = async (title: string, academicYear: number) => {
			clock.advance(60_000);
			return await publish(publishing, ana, { title, subjectId: 'algebra', academicYear });
		};
		await titled('2024, primero', 2024);
		await titled('2025, primero', 2025);
		await titled('2023', 2023);
		await titled('2025, segundo', 2025);
		await titled('2024, segundo', 2024);

		await discovery.runPass();

		expect((await discovery.subject('algebra'))?.documents.map((d) => d.title)).toEqual([
			'2025, segundo',
			'2025, primero',
			'2024, segundo',
			'2024, primero',
			'2023'
		]);
	});

	it('is idempotent: a second pass over the same state changes nothing', async () => {
		const { publishing, discovery } = build();
		const ana = await openAccount(`Ana ${Date.now()}`);
		await publish(publishing, ana, { title: 'Tema 1', subjectId: 'datos', academicYear: 2024 });
		await publish(publishing, ana, { title: 'Tema 2', subjectId: 'datos', academicYear: 2025 });

		await discovery.runPass();
		const once = await discovery.subject('datos');
		await discovery.runPass();

		expect(await discovery.subject('datos')).toEqual(once);
		expect(once?.documents).toHaveLength(2);
	});

	it('erases a Withdrawn Document at the next pass', async () => {
		const { publishing, discovery } = build();
		const ana = await openAccount(`Ana ${Date.now()}`);
		const kept = await publish(publishing, ana, {
			title: 'Se queda',
			subjectId: 'redes',
			academicYear: 2025
		});
		const gone = await publish(publishing, ana, {
			title: 'Se retira',
			subjectId: 'redes',
			academicYear: 2025
		});
		await discovery.runPass();

		expect(await publishing.withdraw({ documentId: gone, contributorId: ana })).toEqual({
			ok: true
		});
		await discovery.runPass();

		expect((await discovery.subject('redes'))?.documents.map((d) => d.id)).toEqual([kept]);
		expect(await database.db.discoveryDocument.findUnique({ where: { id: gone } })).toBeNull();
	});

	// No entry point closes an account yet (ticket #47), so this changes the owner's table
	// directly: the pass must follow whatever the owners hold now.
	it("erases a closed account's Public Name at the next pass and shows no Contributor", async () => {
		const { publishing, discovery } = build();
		const name = `Berta ${Date.now()}`;
		const berta = await openAccount(name);
		const id = await publish(publishing, berta, {
			title: 'Formulario',
			subjectId: 'calculo',
			academicYear: 2024,
			documentType: 'formula-sheet'
		});
		await discovery.runPass();
		const listed = async () =>
			(await discovery.subject('calculo'))?.documents.find((d) => d.id === id);
		expect((await listed())?.contributor).toBe(name);

		await database.db.member.delete({ where: { id: berta } });
		await discovery.runPass();

		expect(await listed()).toEqual({
			id,
			title: 'Formulario',
			documentType: 'formula-sheet',
			academicYear: 2024,
			contributor: null
		});
		expect(await database.db.discoveryDocument.count({ where: { contributor: name } })).toBe(0);
	});

	it('shows no Contributor once Document Publishing has cleared it', async () => {
		const { publishing, discovery } = build();
		const carlos = await openAccount(`Carlos ${Date.now()}`);
		const id = await publish(publishing, carlos, {
			title: 'Ejercicios',
			subjectId: 'datos',
			academicYear: 2023
		});
		await database.db.document.update({ where: { id }, data: { contributorId: null } });

		await discovery.runPass();

		const listed = (await discovery.subject('datos'))?.documents.find((d) => d.id === id);
		expect(listed?.contributor).toBeNull();
	});

	it('takes a change to the details at the next pass', async () => {
		const { publishing, discovery } = build();
		const ana = await openAccount(`Ana ${Date.now()}`);
		const id = await publish(publishing, ana, {
			title: 'Borrador',
			subjectId: 'redes',
			academicYear: 2022
		});
		await discovery.runPass();

		await database.db.document.update({
			where: { id },
			data: { title: 'Apuntes de Redes', subjectId: 'datos', documentType: 'exercises' }
		});
		await discovery.runPass();

		expect((await discovery.subject('redes'))?.documents.map((d) => d.id)).not.toContain(id);
		expect((await discovery.subject('datos'))?.documents.find((d) => d.id === id)).toMatchObject({
			title: 'Apuntes de Redes',
			documentType: 'exercises'
		});
	});
});
