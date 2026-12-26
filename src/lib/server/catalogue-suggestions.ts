// What the search box suggests and /buscar lists: Discovery's matches, with their field's color.
import { fieldOf } from '../degree-fields.ts';
import type { CatalogueSuggestion } from '../catalogue-suggestion.ts';
import { discovery } from './web.ts';

export async function catalogueSuggestions(
	text: string,
	limit: number
): Promise<CatalogueSuggestion[]> {
	const matches = await discovery().find(text, limit);
	return matches.map(({ kind, id, name, degree }) => ({
		kind,
		id,
		name,
		degree: degree.name,
		color: fieldOf(degree.id).color
	}));
}
