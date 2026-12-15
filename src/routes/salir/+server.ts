import { redirect } from '@sveltejs/kit';
import { membership } from '#lib/server/web.ts';
import { clearSessionCookie, SESSION_COOKIE } from '#lib/server/session-cookie.ts';
import type { RequestHandler } from './$types';

/** Signing out ends the session for good, not just on this device's cookie. */
export const POST: RequestHandler = async ({ cookies }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) await membership().signOut(token);
	clearSessionCookie(cookies);
	redirect(303, '/');
};
