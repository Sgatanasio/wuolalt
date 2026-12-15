import type { Database } from '../../db';
import { parseCatalogueFile, type CatalogueFile } from './catalogue-file';

export interface University {
	id: string;
	name: string;
}

export interface Degree {
	id: string;
	universityId: string;
	code: string;
	name: string;
}

export interface Subject {
	id: string;
	degreeId: string;
	code: string;
	name: string;
	/** `null` when the Degree ties the Subject to no single year. */
	yearOfStudy: number | null;
}

/** Everything in the catalogue, for Discovery's re-read pass. */
export interface CatalogueSnapshot {
	universities: University[];
	degrees: Degree[];
	subjects: Subject[];
}

export type LoadResult =
	{ ok: true; added: number; corrected: number } | { ok: false; errors: string[] };

export function createAcademicCatalogue(db: Database) {
	return {
		/**
		 * Loads or corrects the catalogue from a catalogue file's text. Entries are matched by
		 * identity: new ones are added, changed ones corrected, and nothing is ever removed. An
		 * invalid file, or one that moves a Degree or Subject to another parent, changes nothing.
		 */
		async load(text: string): Promise<LoadResult> {
			const parsed = parseCatalogueFile(text);
			if (!parsed.ok) return parsed;
			return await db.$transaction(
				async (tx) => {
					const wanted = flatten(parsed.catalogue);
					const [universities, degrees, subjects] = await Promise.all([
						tx.catalogueUniversity.findMany({
							where: { id: { in: wanted.universities.map((u) => u.id) } }
						}),
						tx.catalogueDegree.findMany({ where: { id: { in: wanted.degrees.map((d) => d.id) } } }),
						tx.catalogueSubject.findMany({
							where: { id: { in: wanted.subjects.map((s) => s.id) } }
						})
					]);

					const errors: string[] = [];
					const existingDegrees = new Map(degrees.map((d) => [d.id, d]));
					const existingSubjects = new Map(subjects.map((s) => [s.id, s]));
					for (const d of wanted.degrees) {
						const before = existingDegrees.get(d.id);
						if (before && before.universityId !== d.universityId)
							errors.push(
								`Degree "${d.id}" belongs to University "${before.universityId}" and can't be moved.`
							);
					}
					for (const s of wanted.subjects) {
						const before = existingSubjects.get(s.id);
						if (before && before.degreeId !== s.degreeId)
							errors.push(
								`Subject "${s.id}" belongs to Degree "${before.degreeId}" and can't be moved.`
							);
					}
					if (errors.length > 0) return { ok: false, errors };

					let added = 0;
					let corrected = 0;
					const existingUniversities = new Map(universities.map((u) => [u.id, u]));
					for (const u of wanted.universities) {
						const before = existingUniversities.get(u.id);
						if (!before) {
							await tx.catalogueUniversity.create({ data: u });
							added++;
						} else if (before.name !== u.name) {
							await tx.catalogueUniversity.update({ where: { id: u.id }, data: u });
							corrected++;
						}
					}
					for (const d of wanted.degrees) {
						const before = existingDegrees.get(d.id);
						if (!before) {
							await tx.catalogueDegree.create({ data: d });
							added++;
						} else if (before.code !== d.code || before.name !== d.name) {
							await tx.catalogueDegree.update({ where: { id: d.id }, data: d });
							corrected++;
						}
					}
					for (const s of wanted.subjects) {
						const before = existingSubjects.get(s.id);
						if (!before) {
							await tx.catalogueSubject.create({ data: s });
							added++;
						} else if (
							before.code !== s.code ||
							before.name !== s.name ||
							before.yearOfStudy !== s.yearOfStudy
						) {
							await tx.catalogueSubject.update({ where: { id: s.id }, data: s });
							corrected++;
						}
					}
					return { ok: true, added, corrected };
				},
				// A whole faculty is a few hundred rows, more than the default 5 seconds may allow.
				{ timeout: 60_000 }
			);
		},

		async subjectExists(id: string): Promise<boolean> {
			return (await db.catalogueSubject.count({ where: { id } })) > 0;
		},

		async university(id: string): Promise<University | null> {
			return await db.catalogueUniversity.findUnique({
				where: { id },
				select: { id: true, name: true }
			});
		},

		async degree(id: string): Promise<Degree | null> {
			return await db.catalogueDegree.findUnique({
				where: { id },
				select: { id: true, universityId: true, code: true, name: true }
			});
		},

		async subject(id: string): Promise<Subject | null> {
			return await db.catalogueSubject.findUnique({
				where: { id },
				select: { id: true, degreeId: true, code: true, name: true, yearOfStudy: true }
			});
		},

		/** The whole catalogue as it is now. */
		async snapshot(): Promise<CatalogueSnapshot> {
			const [universities, degrees, subjects] = await Promise.all([
				db.catalogueUniversity.findMany({ select: { id: true, name: true } }),
				db.catalogueDegree.findMany({
					select: { id: true, universityId: true, code: true, name: true }
				}),
				db.catalogueSubject.findMany({
					select: { id: true, degreeId: true, code: true, name: true, yearOfStudy: true }
				})
			]);
			return { universities, degrees, subjects };
		}
	};
}

export type AcademicCatalogue = ReturnType<typeof createAcademicCatalogue>;

function flatten(file: CatalogueFile): CatalogueSnapshot {
	const universities = file.universities.map(({ id, name }) => ({ id, name }));
	const degrees = file.universities.flatMap((u) =>
		u.degrees.map(({ id, code, name }) => ({ id, universityId: u.id, code, name }))
	);
	const subjects = file.universities.flatMap((u) =>
		u.degrees.flatMap((d) =>
			d.subjects.map(({ id, code, name, yearOfStudy }) => ({
				id,
				degreeId: d.id,
				code,
				name,
				yearOfStudy
			}))
		)
	);
	return { universities, degrees, subjects };
}
