// The mail port as configured by the environment, for web and worker alike.
import type { Mail } from '../ports/mail';
import { createBrevoMail } from './brevo-mail';
import { createOutboxMail } from './outbox-mail';

/**
 * Brevo when BREVO_API_KEY and MAIL_FROM are set; otherwise, for development and end-to-end
 * tests, files in MAIL_OUTBOX_DIR.
 */
export function mailFromEnvironment(env: NodeJS.ProcessEnv = process.env): Mail {
	const { BREVO_API_KEY, BREVO_API_URL, MAIL_FROM, MAIL_OUTBOX_DIR } = env;
	if (BREVO_API_KEY && MAIL_FROM) {
		return createBrevoMail({
			apiKey: BREVO_API_KEY,
			sender: { email: MAIL_FROM, name: 'wuolalt' },
			baseUrl: BREVO_API_URL || undefined
		});
	}
	if (MAIL_OUTBOX_DIR) return createOutboxMail(MAIL_OUTBOX_DIR);
	throw new Error('Set BREVO_API_KEY and MAIL_FROM, or MAIL_OUTBOX_DIR for development');
}
