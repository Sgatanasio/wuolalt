// Which mail the web server and the worker send through, from the environment.
import type { Clock } from '../ports/clock';
import type { Mail } from '../ports/mail';
import { createBrevoMail } from './brevo-mail';
import { createOutboxMail } from './outbox-mail';

/**
 * Brevo when BREVO_API_KEY and MAIL_FROM are set; otherwise, for development and end-to-end
 * tests, files in MAIL_OUTBOX_DIR.
 */
export function mailFromEnvironment(clock: Clock): Mail {
	const { BREVO_API_KEY, BREVO_API_URL, MAIL_FROM, MAIL_OUTBOX_DIR } = process.env;
	if (BREVO_API_KEY && MAIL_FROM)
		return createBrevoMail({
			apiKey: BREVO_API_KEY,
			sender: { email: MAIL_FROM, name: 'wuolalt' },
			baseUrl: BREVO_API_URL || undefined
		});
	if (MAIL_OUTBOX_DIR) return createOutboxMail(MAIL_OUTBOX_DIR, clock);
	throw new Error('Set BREVO_API_KEY and MAIL_FROM, or MAIL_OUTBOX_DIR for development');
}
