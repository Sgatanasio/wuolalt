import { redirect } from '@sveltejs/kit';
import { membership } from '#lib/server/web.ts';
import { clearSessionCookie } from '#lib/server/session-cookie.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.member) redirect(303, '/entrar');
};

export const actions: Actions = {
	/** Closes the signed-in Member's account at once (ADR-0004). */
	default: async ({ locals, cookies }) => {
		if (!locals.member) redirect(303, '/entrar');
		await membership().closeAccount(locals.member.id);
		clearSessionCookie(cookies);
		redirect(303, '/cuenta/cerrada');
	}
};
