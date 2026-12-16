import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../testing/database';
import { createAcademicCatalogue } from '.';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

function file(subjects: object[], degreeName = 'Grado en Ingeniería Informática') {
	return JSON.stringify({
		universities: [
			{
				id: 'uco',
				name: 'Universidad de Córdoba',
				degrees: [{ id: 'gii', code: '0611', name: degreeName, subjects }]
			}
		]
	});
}

const calculo = { id: 'calculo', code: '101400', name: 'Cálculo', yearOfStudy: 1 };
const tfg = { id: 'tfg', code: '101499', name: 'Trabajo Fin de Grado' };

describe('loading the catalogue', () => {
	it('adds every University, Degree and Subject in the file', async () => {
		const catalogue = createAcademicCatalogue(database.db);

		const result = await catalogue.load(file([calculo, tfg]));

		expect(result).toEqual({ ok: true, added: 4, corrected: 0 });
		expect(await catalogue.university('uco')).toEqual({
			id: 'uco',
			name: 'Universidad de Córdoba'
		});
		expect(await catalogue.degree('gii')).toEqual({
			id: 'gii',
			universityId: 'uco',
			code: '0611',
			name: 'Grado en Ingeniería Informática'
		});
		expect(await catalogue.subject('tfg')).toEqual({
			id: 'tfg',
			degreeId: 'gii',
			code: '101499',
			name: 'Trabajo Fin de Grado',
			yearOfStudy: null
		});
		expect(await catalogue.subjectExists('calculo')).toBe(true);
		expect(await catalogue.subjectExists('algebra')).toBe(false);
	});

	it('changes nothing when the same file is loaded again', async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(file([calculo, tfg]));

		expect(await catalogue.load(file([calculo, tfg]))).toEqual({
			ok: true,
			added: 0,
			corrected: 0
		});
	});

	it('corrects names, codes and Years of Study by identity', async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(file([calculo, tfg]));

		const result = await catalogue.load(
			file([{ ...calculo, code: '101401', name: 'Cálculo I', yearOfStudy: 2 }, tfg], 'GII')
		);

		expect(result).toEqual({ ok: true, added: 0, corrected: 2 });
		expect(await catalogue.subject('calculo')).toEqual({
			id: 'calculo',
			degreeId: 'gii',
			code: '101401',
			name: 'Cálculo I',
			yearOfStudy: 2
		});
		expect((await catalogue.degree('gii'))?.name).toBe('GII');
	});

	it('never removes what the file leaves out', async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(file([calculo, tfg]));

		await catalogue.load(file([calculo]));

		expect(await catalogue.subjectExists('tfg')).toBe(true);
	});

	it('refuses an invalid file and changes nothing', async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(file([calculo]));

		const result = await catalogue.load(file([{ ...calculo, name: 'Cálculo I' }, { id: 'x' }]));

		expect(result.ok).toBe(false);
		expect((await catalogue.subject('calculo'))?.name).toBe('Cálculo');
		expect(await catalogue.subjectExists('x')).toBe(false);
	});

	it('refuses to move a Subject to another Degree, since a Subject belongs to exactly one', async () => {
		const catalogue = createAcademicCatalogue(database.db);
		await catalogue.load(file([calculo]));

		const result = await catalogue.load(
			JSON.stringify({
				universities: [
					{
						id: 'uco',
						name: 'Universidad de Córdoba',
						degrees: [{ id: 'gm', code: '0612', name: 'Grado en Matemáticas', subjects: [calculo] }]
					}
				]
			})
		);

		expect(result.ok).toBe(false);
		expect((await catalogue.subject('calculo'))?.degreeId).toBe('gii');
		expect(await catalogue.degree('gm')).toBeNull();
	});
});
