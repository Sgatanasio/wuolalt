/** A Degree or Subject as the search box and /buscar show it. */
export interface CatalogueSuggestion {
	kind: 'degree' | 'subject';
	id: string;
	name: string;
	/** The name of the Degree a Subject belongs to, or the Degree's own. */
	degree: string;
	/** The class of its field's color (degree-fields.ts). */
	color: string;
}
