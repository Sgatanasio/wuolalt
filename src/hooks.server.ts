import type { Handle } from '@sveltejs/kit/hooks';
import { membership } from '#lib/server/web.ts';
import { clearSessionCookie, SESSION_COOKIE } from '#lib/server/session-cookie.ts';

/** Resolves the session cookie to the signed-in Member, in `event.locals.member`. */
export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.member = token ? await membership().memberForSession(token) : null;
	if (token && !event.locals.member) clearSessionCookie(event.cookies);
	return resolve(event);
};
