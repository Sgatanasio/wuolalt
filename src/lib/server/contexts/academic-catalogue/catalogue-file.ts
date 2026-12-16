// The data file the operator writes to load or correct the catalogue (JSON).
//
// {
//   "universities": [{ "id": "uco", "name": "Universidad de Córdoba", "degrees": [
//     { "id": "gii", "code": "0611", "name": "Grado en Ingeniería Informática", "subjects": [
//       { "id": "gii-calculo", "code": "101400", "name": "Cálculo", "yearOfStudy": 1 } ] } ] }]
// }
//
// The `id` of each entry is its identity and never changes: it is how a later load finds the
// entry to correct, and it appears in the site's links. Names, codes and Years of Study can be
// corrected. `yearOfStudy` is optional.

export interface CatalogueFile {
	universities: UniversityEntry[];
}

export interface UniversityEntry {
	id: string;
	name: string;
	degrees: DegreeEntry[];
}

export interface DegreeEntry {
	id: string;
	code: string;
	name: string;
	subjects: SubjectEntry[];
}

export interface SubjectEntry {
	id: string;
	code: string;
	name: string;
	yearOfStudy: number | null;
}

export type ParseResult = { ok: true; catalogue: CatalogueFile } | { ok: false; errors: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Reads and validates a catalogue file. An invalid file is refused whole. */
export function parseCatalogueFile(text: string): ParseResult {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, errors: ['The file is not valid JSON.'] };
	}

	const errors: string[] = [];
	const seen = {
		university: new Set<string>(),
		degree: new Set<string>(),
		subject: new Set<string>()
	};

	const identity = (value: unknown, kind: keyof typeof seen, where: string): string => {
		if (typeof value !== 'string' || !SLUG.test(value)) {
			errors.push(`${where}: "id" must be a lowercase slug such as "gii-calculo".`);
			return '';
		}
		if (seen[kind].has(value)) errors.push(`${where}: the id "${value}" is used twice.`);
		seen[kind].add(value);
		return value;
	};

	const requiredText = (value: unknown, field: string, where: string): string => {
		if (typeof value !== 'string' || value.trim() === '') {
			errors.push(`${where}: "${field}" must be a non-empty string.`);
			return '';
		}
		return value.trim();
	};

	const list = (value: unknown, field: string, where: string, nonEmpty = false): unknown[] => {
		if (!Array.isArray(value)) {
			errors.push(`${where}: "${field}" must be a list.`);
			return [];
		}
		if (nonEmpty && value.length === 0) errors.push(`${where}: "${field}" must not be empty.`);
		return value as unknown[];
	};

	const object = (value: unknown, where: string): Record<string, unknown> => {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) {
			errors.push(`${where} must be an object.`);
			return {};
		}
		return value as Record<string, unknown>;
	};

	const root = object(raw, 'The file');
	const universities = list(root.universities, 'universities', 'The file', true).map((u, i) => {
		const where = `universities[${i}]`;
		const university = object(u, where);
		return {
			id: identity(university.id, 'university', where),
			name: requiredText(university.name, 'name', where),
			degrees: list(university.degrees, 'degrees', where).map((d, j) => {
				const where = `universities[${i}].degrees[${j}]`;
				const degree = object(d, where);
				return {
					id: identity(degree.id, 'degree', where),
					code: requiredText(degree.code, 'code', where),
					name: requiredText(degree.name, 'name', where),
					subjects: list(degree.subjects, 'subjects', where).map((s, k) => {
						const where = `universities[${i}].degrees[${j}].subjects[${k}]`;
						const subject = object(s, where);
						return {
							id: identity(subject.id, 'subject', where),
							code: requiredText(subject.code, 'code', where),
							name: requiredText(subject.name, 'name', where),
							yearOfStudy: yearOfStudy(subject.yearOfStudy, where)
						};
					})
				};
			})
		};
	});

	function yearOfStudy(value: unknown, where: string): number | null {
		if (value === undefined || value === null) return null;
		if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
			errors.push(`${where}: "yearOfStudy" must be a whole number from 1, or left out.`);
			return null;
		}
		return value;
	}

	return errors.length > 0 ? { ok: false, errors } : { ok: true, catalogue: { universities } };
}
