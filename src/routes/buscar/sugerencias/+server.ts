import { json } from '@sveltejs/kit';
import { catalogueSuggestions } from '#lib/server/catalogue-suggestions.ts';
import type { RequestHandler } from './$types';

const LIMIT = 6;

export const GET: RequestHandler = async ({ url }) =>
	json(await catalogueSuggestions(url.searchParams.get('q') ?? '', LIMIT));
