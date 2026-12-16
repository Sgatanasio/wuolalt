// Cloudflare Turnstile's server-side check, which stands in front of sending sign-in codes:
// https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
// With no keys configured it is turned off: no widget is shown and every request passes.

export interface TurnstileKeys {
	siteKey: string;
	secretKey: string;
	/** Cloudflare's siteverify endpoint, or a stub of it in tests. */
	verifyUrl?: string;
}

export interface Turnstile {
	/** The public key the widget needs, or `null` when the check is turned off. */
	siteKey: string | null;
	/** Whether the widget's token proves a person, according to Cloudflare. */
	verify(token: string, ip: string): Promise<boolean>;
}

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Cloudflare's documented test keys: https://developers.cloudflare.com/turnstile/troubleshooting/testing/ */
export const TURNSTILE_TEST_KEYS = {
	alwaysPassesSiteKey: '1x00000000000000000000AA',
	alwaysBlocksSiteKey: '2x00000000000000000000AB',
	alwaysPassesSecret: '1x0000000000000000000000000000000AA',
	alwaysFailsSecret: '2x0000000000000000000000000000000AA'
} as const;

export function createTurnstile(keys: TurnstileKeys | null): Turnstile {
	if (!keys) return { siteKey: null, verify: () => Promise.resolve(true) };
	const { siteKey, secretKey, verifyUrl = SITEVERIFY_URL } = keys;
	return {
		siteKey,
		async verify(token, ip) {
			if (!token) return false;
			try {
				const response = await fetch(verifyUrl, {
					method: 'POST',
					body: new URLSearchParams({ secret: secretKey, response: token, remoteip: ip }),
					signal: AbortSignal.timeout(10_000)
				});
				if (!response.ok) return false;
				const outcome = (await response.json()) as { success?: unknown };
				return outcome.success === true;
			} catch {
				return false;
			}
		}
	};
}
