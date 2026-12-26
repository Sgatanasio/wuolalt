import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fieldOf, groupByField, OTHER_FIELD } from './degree-fields';

const catalogue = JSON.parse(readFileSync('catalogue/uco.json', 'utf8')) as {
	universities: { degrees: { id: string }[] }[];
};

describe('the field a Degree is shown under', () => {
	it("is set for every Degree in UCO's catalogue", () => {
		const degrees = catalogue.universities.flatMap((university) => university.degrees);

		expect(degrees.filter((degree) => fieldOf(degree.id) === OTHER_FIELD)).toEqual([]);
	});

	it('is "Otros grados" for a Degree that has none, so it is still shown', () => {
		expect(groupByField([{ id: 'nuevo' }, { id: 'gii' }])).toEqual([
			{ name: 'Ingeniería', color: 'marron', degrees: [{ id: 'gii' }] },
			{ ...OTHER_FIELD, degrees: [{ id: 'nuevo' }] }
		]);
	});
});
