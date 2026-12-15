import { discovery } from '#lib/server/web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	universities: await discovery().universities()
});
