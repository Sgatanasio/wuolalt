import { catalogueSuggestions } from '#lib/server/catalogue-suggestions.ts';
import type { PageServerLoad } from './$types';

const LIMIT = 100;

export const load: PageServerLoad = async ({ url }) => {
	const text = (url.searchParams.get('q') ?? '').trim();
	// One more than are shown, to know whether some are left out.
	const matches = await catalogueSuggestions(text, LIMIT + 1);
	return { text, matches: matches.slice(0, LIMIT), more: matches.length > LIMIT };
};
