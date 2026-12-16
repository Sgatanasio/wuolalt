import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
	publicName: locals.member?.publicName ?? null
});
