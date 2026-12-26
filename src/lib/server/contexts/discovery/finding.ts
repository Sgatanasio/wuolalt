// Finding a Degree or a Subject by its name. It doesn't search Documents.
import type { Database } from '../../db';

export interface CatalogueMatch {
	kind: 'degree' | 'subject';
	id: string;
	name: string;
	/** The Degree itself, or the one the Subject belongs to. */
	degree: { id: string; name: string };
}

/** Longer text than any name: what is past this is ignored. */
const TEXT_MAX_LENGTH = 200;

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Without accents or capitals, so "calculo" finds "Cálculo". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function rankOf(name: string, wanted: string): number {
	const names = [name, name.replace(/^grado en /, '')];
	if (names.includes(wanted)) return 0;
	return names.some((n) => n.startsWith(wanted)) ? 1 : 2;
}

export function createFinding(db: Database) {
	return {
		/**
		 * The Degrees and Subjects whose name has every word of the text. The name that is exactly
		 * the text comes first, then those that start with it, then the rest; Degrees come before
		 * Subjects within each. "Grado en" doesn't count, so "química" is exactly "Grado en Química".
		 */
		async find(text: string, limit: number): Promise<CatalogueMatch[]> {
			const wanted = plain(text.slice(0, TEXT_MAX_LENGTH)).trim();
			const words = wanted.split(/\s+/).filter(Boolean);
			if (words.length === 0) return [];

			// The whole catalogue is a few thousand short names, so they are compared here.
			const [degrees, subjects] = await Promise.all([
				db.discoveryDegree.findMany({ select: { id: true, name: true } }),
				db.discoverySubject.findMany({ select: { id: true, name: true, degreeId: true } })
			]);
			const degreeById = new Map(degrees.map((degree) => [degree.id, degree]));
			const everything: CatalogueMatch[] = [
				...degrees.map((degree) => ({ kind: 'degree' as const, ...degree, degree })),
				...subjects.flatMap(({ id, name, degreeId }) => {
					const degree = degreeById.get(degreeId);
					return degree ? [{ kind: 'subject' as const, id, name, degree }] : [];
				})
			];

			return everything
				.map((match) => ({ match, name: plain(match.name) }))
				.filter(({ name }) => words.every((word) => name.includes(word)))
				.map(({ match, name }) => ({
					match,
					rank: rankOf(name, wanted)
				}))
				.sort(
					(a, b) =>
						a.rank - b.rank ||
						Number(a.match.kind === 'subject') - Number(b.match.kind === 'subject') ||
						collator.compare(a.match.name, b.match.name) ||
						collator.compare(a.match.degree.name, b.match.degree.name)
				)
				.slice(0, limit)
				.map(({ match }) => match);
		}
	};
}
