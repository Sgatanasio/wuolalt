// The cookie that carries a Member's session token.
import type { Cookies } from '@sveltejs/kit';
import type { Session } from './contexts/membership';

export const SESSION_COOKIE = 'sesion';

export function setSessionCookie(cookies: Cookies, session: Session): void {
	cookies.set(SESSION_COOKIE, session.token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		expires: session.expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
