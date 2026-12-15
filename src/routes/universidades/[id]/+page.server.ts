import { error } from '@sveltejs/kit';
import { discovery } from '#lib/server/web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const page = await discovery().university(params.id);
	if (!page) error(404, 'No existe esa universidad.');
	return page;
};
