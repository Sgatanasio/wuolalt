import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { createAcademicCatalogue } from '../academic-catalogue';
import { createDocumentListing } from '../document-publishing';
import { createPublicNames } from '../membership';
import { createDiscovery, type Discovery } from '.';

let database: TestDatabase;
let discovery: Discovery;

beforeAll(async () => {
	database = await startTestDatabase();
	const catalogue = createAcademicCatalogue(database.db);
	discovery = createDiscovery({
		db: database.db,
		catalogue,
		documents: createDocumentListing(database.db),
		members: createPublicNames(database.db)
	});
	const subject = (id: string, name: string) => ({ id, code: id, name, yearOfStudy: 1 });
	await catalogue.load(
		JSON.stringify({
			universities: [
				{
					id: 'uco',
					name: 'Universidad de Córdoba',
					degrees: [
						{
							id: 'quimica',
							code: '1',
							name: 'Grado en Química',
							subjects: [
								subject('ampliacion', 'Ampliación de Cálculo'),
								subject('numerico', 'Cálculo Numérico y Estadística')
							]
						},
						{
							id: 'gii',
							code: '2',
							name: 'Grado en Ingeniería Informática',
							subjects: [
								subject('calculo', 'Cálculo'),
								subject('quimica-general', 'Química para Informática')
							]
						}
					]
				}
			]
		})
	);
	await discovery.runPass();
});
afterAll(async () => await database?.stop());

const ids = async (text: string, limit = 10) =>
	(await discovery.find(text, limit)).map((match) => match.id);

describe('finding a Degree or Subject by name', () => {
	it('ignores accents and capitals, and puts the exact name first, then names that start with it', async () => {
		expect(await ids('CALCULO')).toEqual(['calculo', 'numerico', 'ampliacion']);
	});

	it('needs every word, in any order', async () => {
		expect(await ids('estadistica calculo')).toEqual(['numerico']);
		expect(await ids('calculo romano')).toEqual([]);
	});

	it('puts Degrees before Subjects whatever "Grado en" says, and says which Degree a Subject belongs to', async () => {
		expect(await discovery.find('quimica', 10)).toEqual([
			{
				kind: 'degree',
				id: 'quimica',
				name: 'Grado en Química',
				degree: { id: 'quimica', name: 'Grado en Química' }
			},
			{
				kind: 'subject',
				id: 'quimica-general',
				name: 'Química para Informática',
				degree: { id: 'gii', name: 'Grado en Ingeniería Informática' }
			}
		]);
		expect(await ids('informatica')).toEqual(['gii', 'quimica-general']);
	});

	it('gives at most as many as asked for, and nothing for no text', async () => {
		expect(await ids('calculo', 2)).toEqual(['calculo', 'numerico']);
		expect(await ids('   ')).toEqual([]);
	});
});
