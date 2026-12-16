import { fail, redirect } from '@sveltejs/kit';
import { membership, turnstile } from '#lib/server/web.ts';
import { PUBLIC_NAME_MAX_LENGTH } from '#lib/server/contexts/membership/index.ts';
import { setSessionCookie } from '#lib/server/session-cookie.ts';
import type { Actions, PageServerLoad } from './$types';

const REFUSALS = {
	'not-uco': 'Por ahora solo se pueden abrir cuentas con una dirección @uco.es.',
	'rate-limited':
		'Se han pedido demasiados códigos para esta dirección o desde esta conexión. Espera una hora y vuelve a pedirlo.',
	'mail-failed':
		'No hemos podido enviar el correo con tu código. Inténtalo de nuevo en unos minutos.',
	'not-human': 'No hemos podido comprobar que no eres un robot. Inténtalo de nuevo.',
	'invalid-code': 'El código no es válido o ha caducado. Revisa el correo o pide uno nuevo.',
	'public-name-taken': 'Ese nombre público ya lo usa otra persona. Elige otro.',
	'public-name-invalid': `Escribe un nombre público de 1 a ${PUBLIC_NAME_MAX_LENGTH} caracteres.`
} as const;

export const load: PageServerLoad = ({ locals }) => {
	if (locals.member) redirect(303, '/');
	return { turnstileSiteKey: turnstile().siteKey, publicNameMaxLength: PUBLIC_NAME_MAX_LENGTH };
};

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}

export const actions: Actions = {
	/** Step 1: send a code to the address. */
	codigo: async ({ request, getClientAddress }) => {
		const form = await request.formData();
		const email = field(form, 'email').trim();
		const ip = getClientAddress();

		if (!(await turnstile().verify(field(form, 'cf-turnstile-response'), ip))) {
			return fail(400, { step: 'email' as const, email, error: REFUSALS['not-human'] });
		}
		const result = await membership().requestCode({ email, ip });
		if (!result.ok) {
			return fail(result.reason === 'rate-limited' ? 429 : 400, {
				step: 'email' as const,
				email,
				error: REFUSALS[result.reason]
			});
		}
		return { step: 'code' as const, email };
	},

	/** Step 2: exchange the code for a session, asking for a Public Name the first time. */
	entrar: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = field(form, 'email');
		const code = field(form, 'code');
		const publicName = form.has('publicName') ? field(form, 'publicName') : undefined;

		const result = await membership().signIn({ email, code, publicName });
		if (result.ok) {
			setSessionCookie(cookies, result.session);
			redirect(303, '/');
		}
		if (result.reason === 'invalid-code') {
			return fail(400, { step: 'code' as const, email, error: REFUSALS['invalid-code'] });
		}
		if (result.reason === 'public-name-required') {
			return { step: 'name' as const, email, code };
		}
		return fail(400, {
			step: 'name' as const,
			email,
			code,
			publicName,
			error: REFUSALS[result.reason]
		});
	}
};
