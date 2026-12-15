// Discovery's copy of the catalogue, and the part of the re-read pass that keeps it in line with
// the Academic Catalogue (ADR-0008).
import type { Database } from '../../db';
import type { CatalogueSnapshot } from '../academic-catalogue';

export interface CatalogueSource {
	snapshot(): Promise<CatalogueSnapshot>;
}

/** Adds what is new, corrects what changed and erases what is no longer in the catalogue. */
export async function syncCatalogue(db: Database, source: CatalogueSource): Promise<void> {
	const wanted = await source.snapshot();
	await db.$transaction(async (tx) => {
		const [universities, degrees, subjects] = await Promise.all([
			tx.discoveryUniversity.findMany(),
			tx.discoveryDegree.findMany(),
			tx.discoverySubject.findMany()
		]);

		const u = difference(universities, wanted.universities);
		for (const row of u.changed)
			await tx.discoveryUniversity.upsert({ where: { id: row.id }, create: row, update: row });
		await tx.discoveryUniversity.deleteMany({ where: { id: { in: u.gone } } });

		const d = difference(degrees, wanted.degrees);
		for (const row of d.changed)
			await tx.discoveryDegree.upsert({ where: { id: row.id }, create: row, update: row });
		await tx.discoveryDegree.deleteMany({ where: { id: { in: d.gone } } });

		const s = difference(subjects, wanted.subjects);
		for (const row of s.changed)
			await tx.discoverySubject.upsert({ where: { id: row.id }, create: row, update: row });
		await tx.discoverySubject.deleteMany({ where: { id: { in: s.gone } } });
	});
}

/** Which wanted rows are new or differ from the copy, and which copied rows are no longer wanted. */
function difference<Row extends { id: string }>(copy: Row[], wanted: Row[]) {
	const copied = new Map(copy.map((row) => [row.id, row]));
	const wantedIds = new Set(wanted.map((row) => row.id));
	return {
		changed: wanted.filter((row) => {
			const before = copied.get(row.id);
			return (
				!before ||
				Object.keys(row).some((key) => before[key as keyof Row] !== row[key as keyof Row])
			);
		}),
		gone: copy.filter((row) => !wantedIds.has(row.id)).map((row) => row.id)
	};
}
