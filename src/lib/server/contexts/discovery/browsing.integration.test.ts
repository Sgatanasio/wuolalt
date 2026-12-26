import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { createAcademicCatalogue } from '../academic-catalogue';
import { createDocumentListing } from '../document-publishing';
import { createPublicNames } from '../membership';
import { createDiscovery } from '.';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

function build() {
	const catalogue = createAcademicCatalogue(database.db);
	return {
		catalogue,
		discovery: createDiscovery({
			db: database.db,
			catalogue,
			documents: createDocumentListing(database.db),
			members: createPublicNames(database.db)
		})
	};
}

const uco = { id: 'uco', name: 'Universidad de Córdoba' };
const gii = { id: 'gii', code: '0611', name: 'Grado en Ingeniería Informática' };
const subjects = {
	calculo: { id: 'calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 },
	algebra: { id: 'algebra', code: '101402', name: 'Álgebra Lineal', yearOfStudy: 1 },
	datos: { id: 'datos', code: '101410', name: 'Estructuras de Datos', yearOfStudy: 2 },
	inteligentes: { id: 'inteligentes', code: '101450', name: 'Sistemas Inteligentes' },
	cuarto: { id: 'cuarto', code: '101440', name: 'Ingeniería del Software', yearOfStudy: 4 }
};

function file(subjectList: object[], degreeName = gii.name) {
	return JSON.stringify({
		universities: [
			{
				...uco,
				degrees: [
					{ ...gii, name: degreeName, subjects: subjectList },
					{ id: 'gm', code: '0612', name: 'Grado en Matemáticas', subjects: [] }
				]
			}
		]
	});
}

describe('browsing the catalogue', () => {
	it("shows a University's Degrees after a pass", async () => {
		const { catalogue, discovery } = build();
		await catalogue.load(file(Object.values(subjects)));

		await discovery.runPass();

		expect(await discovery.universities()).toEqual([uco]);
		expect(await discovery.university('uco')).toEqual({
			university: uco,
			degrees: [
				{ ...gii, subjects: 5 },
				{ id: 'gm', code: '0612', name: 'Grado en Matemáticas', subjects: 0 }
			]
		});
		expect(await discovery.university('nowhere')).toBeNull();
	});

	it("groups a Degree's Subjects by Year of Study, with Subjects of no Year in a group of their own at the end", async () => {
		const { catalogue, discovery } = build();
		await catalogue.load(file(Object.values(subjects)));
		await discovery.runPass();

		const degree = await discovery.degree('gii');

		expect(degree).toEqual({
			university: uco,
			degree: gii,
			years: [
				{
					yearOfStudy: 1,
					subjects: [
						{ id: 'algebra', code: '101402', name: 'Álgebra Lineal' },
						{ id: 'calculo', code: '101400', name: 'Cálculo' }
					]
				},
				{
					yearOfStudy: 2,
					subjects: [{ id: 'datos', code: '101410', name: 'Estructuras de Datos' }]
				},
				{
					yearOfStudy: 4,
					subjects: [{ id: 'cuarto', code: '101440', name: 'Ingeniería del Software' }]
				},
				{
					yearOfStudy: null,
					subjects: [{ id: 'inteligentes', code: '101450', name: 'Sistemas Inteligentes' }]
				}
			]
		});
		expect(await discovery.degree('nowhere')).toBeNull();
	});

	it('shows a Subject with no Documents as having none', async () => {
		const { catalogue, discovery } = build();
		await catalogue.load(file(Object.values(subjects)));
		await discovery.runPass();

		expect(await discovery.subject('datos')).toEqual({
			university: uco,
			degree: gii,
			subject: { id: 'datos', code: '101410', name: 'Estructuras de Datos', yearOfStudy: 2 },
			documents: []
		});
		expect(await discovery.subject('nowhere')).toBeNull();
	});

	it('takes a correction of a name, code or Year of Study after one pass', async () => {
		const { catalogue, discovery } = build();
		await catalogue.load(file(Object.values(subjects)));
		await discovery.runPass();

		await catalogue.load(
			file(
				[{ ...subjects.datos, code: '101411', name: 'Estructuras de Datos I', yearOfStudy: 3 }],
				'GII'
			)
		);
		expect((await discovery.subject('datos'))?.subject.name).toBe('Estructuras de Datos');

		await discovery.runPass();

		const subject = await discovery.subject('datos');
		expect(subject?.subject).toEqual({
			id: 'datos',
			code: '101411',
			name: 'Estructuras de Datos I',
			yearOfStudy: 3
		});
		expect(subject?.degree.name).toBe('GII');
		expect((await discovery.degree('gii'))?.years.map((y) => y.yearOfStudy)).toEqual([
			1,
			3,
			4,
			null
		]);
	});
});
