import { discovery } from '#lib/server/web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const universities = await discovery().universities();
	const pages = await Promise.all(universities.map(({ id }) => discovery().university(id)));
	return { universities: pages.filter((page) => page !== null) };
};
