// The mail port over Brevo's transactional email API (ADR-0007):
// https://developers.brevo.com/reference/sendtransacemail
// Brevo itself must be set never to store message bodies and to keep logs for the shortest time;
// those are account settings, not part of the request.
import type { Mail } from '../ports/mail';

export interface BrevoMailOptions {
	apiKey: string;
	sender: { email: string; name: string };
	/** Brevo's API, or a stub of it in tests. */
	baseUrl?: string;
}

export const BREVO_API = 'https://api.brevo.com';

export function createBrevoMail({ apiKey, sender, baseUrl = BREVO_API }: BrevoMailOptions): Mail {
	return {
		async send(message) {
			let response: Response;
			try {
				response = await fetch(new URL('/v3/smtp/email', baseUrl), {
					method: 'POST',
					headers: {
						accept: 'application/json',
						'content-type': 'application/json',
						'api-key': apiKey
					},
					body: JSON.stringify({
						sender,
						to: [{ email: message.to }],
						subject: message.subject,
						textContent: message.text
					}),
					signal: AbortSignal.timeout(10_000)
				});
			} catch {
				throw new Error('Brevo could not be reached');
			}
			// Errors never quote the message or Brevo's answer, which may contain the address.
			await response.body?.cancel();
			if (!response.ok) throw new Error(`Brevo answered ${response.status}`);
		}
	};
}
