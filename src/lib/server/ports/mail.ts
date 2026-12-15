/** Sends an email (Brevo in production). Nothing about the message is kept once sent. */
export interface Mail {
	send(message: MailMessage): Promise<void>;
}

export interface MailMessage {
	to: string;
	subject: string;
	text: string;
}
