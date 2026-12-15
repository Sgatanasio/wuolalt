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
		membership: createMembership({ db, mail, clock }),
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
});
