import { error } from '@sveltejs/kit';
import { discovery } from '#lib/server/web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const page = await discovery().degree(params.id);
	if (!page) error(404, 'No existe ese grado.');
	return page;
};
