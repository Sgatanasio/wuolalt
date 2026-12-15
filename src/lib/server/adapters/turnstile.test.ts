// Turnstile's server-side check against a local stub of Cloudflare's siteverify endpoint.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createTurnstile, TURNSTILE_TEST_KEYS } from './turnstile';

let server: Server | undefined;
afterEach(
	() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
);

/** A stub of siteverify that passes only the always-pass test secret, as Cloudflare does. */
async function stubSiteverify() {
	const received: URLSearchParams[] = [];
	server = createServer((request, response) => {
		let raw = '';
		request.on('data', (chunk: Buffer) => (raw += chunk.toString()));
		request.on('end', () => {
			const form = new URLSearchParams(raw);
			received.push(form);
			const success = form.get('secret') === TURNSTILE_TEST_KEYS.alwaysPassesSecret;
			response.writeHead(200, { 'content-type': 'application/json' });
			response.end(
				JSON.stringify(
					success
						? { success: true, 'error-codes': [], hostname: 'example.com' }
						: { success: false, 'error-codes': ['invalid-input-response'] }
				)
			);
		});
	});
	await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
	const { port } = server.address() as AddressInfo;
	return { received, verifyUrl: `http://127.0.0.1:${port}/turnstile/v0/siteverify` };
}

describe('the Turnstile check', () => {
	it('passes a token that siteverify accepts, sending the secret, the token and the IP address', async () => {
		const siteverify = await stubSiteverify();
		const turnstile = createTurnstile({
			siteKey: TURNSTILE_TEST_KEYS.alwaysPassesSiteKey,
			secretKey: TURNSTILE_TEST_KEYS.alwaysPassesSecret,
			verifyUrl: siteverify.verifyUrl
		});

		expect(await turnstile.verify('XXXX.DUMMY.TOKEN.XXXX', '192.0.2.1')).toBe(true);
		expect(Object.fromEntries(siteverify.received[0])).toEqual({
			secret: TURNSTILE_TEST_KEYS.alwaysPassesSecret,
			response: 'XXXX.DUMMY.TOKEN.XXXX',
			remoteip: '192.0.2.1'
		});
	});

	it('fails a token that siteverify refuses', async () => {
		const siteverify = await stubSiteverify();
		const turnstile = createTurnstile({
			siteKey: TURNSTILE_TEST_KEYS.alwaysPassesSiteKey,
			secretKey: TURNSTILE_TEST_KEYS.alwaysFailsSecret,
			verifyUrl: siteverify.verifyUrl
		});

		expect(await turnstile.verify('XXXX.DUMMY.TOKEN.XXXX', '192.0.2.1')).toBe(false);
	});

	it('fails a missing token without asking Cloudflare', async () => {
		const siteverify = await stubSiteverify();
		const turnstile = createTurnstile({
			siteKey: TURNSTILE_TEST_KEYS.alwaysPassesSiteKey,
			secretKey: TURNSTILE_TEST_KEYS.alwaysPassesSecret,
			verifyUrl: siteverify.verifyUrl
		});

		expect(await turnstile.verify('', '192.0.2.1')).toBe(false);
		expect(siteverify.received).toEqual([]);
	});

	it('fails when Cloudflare can not be reached', async () => {
		const turnstile = createTurnstile({
			siteKey: TURNSTILE_TEST_KEYS.alwaysPassesSiteKey,
			secretKey: TURNSTILE_TEST_KEYS.alwaysPassesSecret,
			verifyUrl: 'http://127.0.0.1:1/turnstile/v0/siteverify'
		});

		expect(await turnstile.verify('XXXX.DUMMY.TOKEN.XXXX', '192.0.2.1')).toBe(false);
	});

	it('passes everything and shows no widget when it is turned off', async () => {
		const turnstile = createTurnstile(null);

		expect(turnstile.siteKey).toBeNull();
		expect(await turnstile.verify('', '192.0.2.1')).toBe(true);
	});
});
