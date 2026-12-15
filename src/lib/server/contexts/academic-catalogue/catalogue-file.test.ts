import { describe, expect, it } from 'vitest';
import { parseCatalogueFile } from '.';

const valid = {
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
						{ id: 'gii-tfg', code: '101499', name: 'Trabajo Fin de Grado' }
					]
				}
			]
		}
	]
};

describe('the catalogue file', () => {
	it('is accepted when every University, Degree and Subject is complete', () => {
		const result = parseCatalogueFile(JSON.stringify(valid));

		expect(result).toEqual({
			ok: true,
			catalogue: {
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
									{ id: 'gii-tfg', code: '101499', name: 'Trabajo Fin de Grado', yearOfStudy: null }
								]
							}
						]
					}
				]
			}
		});
	});

	it('is refused when it is not JSON', () => {
		expect(parseCatalogueFile('universities: []').ok).toBe(false);
	});

	it.each([
		['a University has no name', { universities: [{ id: 'uco', degrees: [] }] }],
		['a Degree has no official code', withDegree({ id: 'gii', name: 'GII', subjects: [] })],
		['a Subject has an empty name', withSubject({ id: 'gii-calculo', code: '101400', name: '  ' })],
		[
			'a Year of Study is not a whole number from 1',
			withSubject({ id: 'gii-calculo', code: '101400', name: 'Cálculo', yearOfStudy: 0 })
		],
		[
			'an identity is not a lowercase slug',
			withSubject({ id: 'GII Cálculo', code: '101400', name: 'Cálculo' })
		],
		['there are no Universities', { universities: [] }],
		[
			'two Subjects share an identity',
			withDegree({
				id: 'gii',
				code: '0611',
				name: 'GII',
				subjects: [
					{ id: 'calculo', code: '1', name: 'Cálculo' },
					{ id: 'calculo', code: '2', name: 'Cálculo II' }
				]
			})
		]
	])('is refused when %s', (_, file) => {
		const result = parseCatalogueFile(JSON.stringify(file));

		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.errors.length).toBeGreaterThan(0);
	});
});

function withDegree(degree: unknown) {
	return { universities: [{ id: 'uco', name: 'UCO', degrees: [degree] }] };
}

function withSubject(subject: unknown) {
	return withDegree({ id: 'gii', code: '0611', name: 'GII', subjects: [subject] });
}
