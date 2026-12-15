// The Brevo adapter against a local stub of Brevo's HTTP API. The real API is never called.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createBrevoMail } from './brevo-mail';

interface Received {
	method: string | undefined;
	url: string | undefined;
	headers: IncomingMessage['headers'];
	body: unknown;
}

let server: Server | undefined;
afterEach(
	() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
);

/** Starts a stub of Brevo that answers every request with `status` and `body`. */
async function stubBrevo(status: number, body: unknown) {
	const received: Received[] = [];
	server = createServer((request, response) => {
		let raw = '';
		request.on('data', (chunk: Buffer) => (raw += chunk.toString()));
		request.on('end', () => {
			received.push({
				method: request.method,
				url: request.url,
				headers: request.headers,
				body: JSON.parse(raw) as unknown
			});
			response.writeHead(status, { 'content-type': 'application/json' });
			response.end(JSON.stringify(body));
		});
	});
	await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
	const { port } = server.address() as AddressInfo;
	return { received, baseUrl: `http://127.0.0.1:${port}` };
}

const message = {
	to: 'ana@uco.es',
	subject: 'Tu código para entrar en wuolalt: 123456',
	text: 'Tu código es 123456.'
};

describe('the Brevo mail adapter', () => {
	it('sends a plain-text transactional email with the API key', async () => {
		// Brevo answers 201 with the message's id (POST /v3/smtp/email).
		const brevo = await stubBrevo(201, {
			messageId: '<201912161452.12345678@smtp-relay.mailin.fr>'
		});
		const mail = createBrevoMail({
			apiKey: 'xkeysib-test',
			sender: { email: 'no-responder@wuolalt.example', name: 'wuolalt' },
			baseUrl: brevo.baseUrl
		});

		await mail.send(message);

		expect(brevo.received).toHaveLength(1);
		const [request] = brevo.received;
		expect(request.method).toBe('POST');
		expect(request.url).toBe('/v3/smtp/email');
		expect(request.headers['api-key']).toBe('xkeysib-test');
		expect(request.headers['content-type']).toMatch(/^application\/json/);
		expect(request.body).toEqual({
			sender: { email: 'no-responder@wuolalt.example', name: 'wuolalt' },
			to: [{ email: 'ana@uco.es' }],
			subject: 'Tu código para entrar en wuolalt: 123456',
			textContent: 'Tu código es 123456.'
		});
	});

	it('fails when Brevo refuses the message, without quoting the message or the address', async () => {
		// Brevo's documented error shape: { code, message }.
		const brevo = await stubBrevo(400, {
			code: 'invalid_parameter',
			message: 'email is not valid'
		});
		const mail = createBrevoMail({
			apiKey: 'xkeysib-test',
			sender: { email: 'no-responder@wuolalt.example', name: 'wuolalt' },
			baseUrl: brevo.baseUrl
		});

		const sending = mail.send(message);

		await expect(sending).rejects.toThrow('Brevo answered 400');
		const error: unknown = await sending.catch((e: unknown) => e);
		expect(String(error)).not.toContain('ana@uco.es');
		expect(String(error)).not.toContain('123456');
	});

	it('fails when Brevo can not be reached', async () => {
		const mail = createBrevoMail({
			apiKey: 'xkeysib-test',
			sender: { email: 'no-responder@wuolalt.example', name: 'wuolalt' },
			baseUrl: 'http://127.0.0.1:1'
		});

		await expect(mail.send(message)).rejects.toThrow('Brevo could not be reached');
	});
});
