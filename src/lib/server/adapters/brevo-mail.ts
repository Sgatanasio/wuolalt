// The mail port over Brevo's transactional email API (ADR-0007):
// https://developers.brevo.com/reference/sendtransacemail
// https://developers.brevo.com/reference/deletesmtplog (erasing an address's logs)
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
	/**
	 * Calls Brevo and gives the status. Errors never quote the request or Brevo's answer, which
	 * may contain the address.
	 */
	async function call(path: string, init: RequestInit): Promise<number> {
		let response: Response;
		try {
			response = await fetch(new URL(path, baseUrl), {
				...init,
				headers: { accept: 'application/json', 'api-key': apiKey, ...init.headers },
				signal: AbortSignal.timeout(10_000)
			});
		} catch {
			throw new Error('Brevo could not be reached');
		}
		await response.body?.cancel();
		return response.status;
	}

	return {
		async send(message) {
			const status = await call('/v3/smtp/email', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					sender,
					to: [{ email: message.to }],
					subject: message.subject,
					textContent: message.text
				})
			});
			if (status < 200 || status >= 300) throw new Error(`Brevo answered ${status}`);
		},

		async eraseLogsFor(address) {
			const status = await call(`/v3/smtp/log/${encodeURIComponent(address)}`, {
				method: 'DELETE'
			});
			// 404: Brevo has no logs for the address, so there is nothing left to erase.
			if (status === 404) return;
			if (status < 200 || status >= 300) throw new Error(`Brevo answered ${status}`);
		}
	};
}
