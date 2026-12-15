/** Sends an email (Brevo in production). Nothing about the message is kept once sent. */
export interface Mail {
	send(message: MailMessage): Promise<void>;
	/**
	 * Asks the email service to erase its logs for an address, when an account closes
	 * (ADR-0007). An address with no logs left counts as erased. Fails if the service can't be
	 * asked now, so the caller can retry.
	 */
	eraseLogsFor(address: string): Promise<void>;
}

export interface MailMessage {
	to: string;
	subject: string;
	text: string;
}
