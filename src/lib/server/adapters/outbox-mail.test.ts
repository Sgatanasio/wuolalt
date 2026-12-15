import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { FakeClock } from '../testing/fakes';
import { createOutboxMail } from './outbox-mail';

let dir: string | undefined;
afterEach(async () => dir && (await rm(dir, { recursive: true, force: true })));

it('names each message by the time on the clock, so the newest sorts last', async () => {
	dir = await mkdtemp(path.join(tmpdir(), 'outbox-'));
	const clock = new FakeClock('2026-03-01T10:00:00Z');
	const outbox = createOutboxMail(dir, clock);

	await outbox.send({ to: 'b@uco.es', subject: 'Segundo', text: '' });
	clock.advance(-60_000);
	await outbox.send({ to: 'a@uco.es', subject: 'Primero', text: '' });

	const files = (await readdir(dir)).sort();
	expect(files[0]).toMatch(/^001772359140000-/);
	expect(files[1]).toMatch(/^001772359200000-/);
});
