import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../testing/database';
import type { FileStore } from '../ports/file-store';
import { FakeClock, FakeFileStore } from '../testing/fakes';
import { createErasureFile, ERASURE_FILE_KEY } from '.';

let database: TestDatabase;
beforeAll(async () => (database = await startTestDatabase()));
afterAll(async () => await database?.stop());

const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';
const OTHER_DOCUMENT = '00000000-0000-4000-8000-0000000000d2';
const ACCOUNT = '00000000-0000-4000-8000-0000000000a1';
const HOUR = 60 * 60 * 1000;

function setUp() {
	const clock = new FakeClock('2026-03-01T10:00:00Z');
	const files = new FakeFileStore();
	return { clock, files, erasures: createErasureFile({ db: database.db, files, clock }) };
}

describe('the erasure file', () => {
	it('is empty before anything is erased', async () => {
		const { erasures } = setUp();
		expect(await erasures.entries()).toEqual([]);
	});

	it('keeps each identity appended with when it was appended', async () => {
		const { clock, erasures } = setUp();
		await erasures.append({ kind: 'document', id: DOCUMENT });
		clock.advance(HOUR);
		await erasures.append({ kind: 'account', id: ACCOUNT });

		expect(await erasures.entries()).toEqual([
			{ kind: 'document', id: DOCUMENT, at: new Date('2026-03-01T10:00:00Z') },
			{ kind: 'account', id: ACCOUNT, at: new Date('2026-03-01T11:00:00Z') }
		]);
	});

	it('holds only identities and timestamps', async () => {
		const { files, erasures } = setUp();
		await erasures.append({ kind: 'document', id: DOCUMENT });

		const stored = JSON.parse(new TextDecoder().decode(files.files.get(ERASURE_FILE_KEY))) as {
			entries: object[];
		};
		expect(stored.entries).toEqual([
			{ kind: 'document', id: DOCUMENT, at: '2026-03-01T10:00:00.000Z' }
		]);
	});

	it('drops entries older than 25 hours when it is appended to', async () => {
		const { clock, erasures } = setUp();
		await erasures.append({ kind: 'document', id: DOCUMENT });
		clock.advance(25 * HOUR);
		await erasures.append({ kind: 'account', id: ACCOUNT });
		expect((await erasures.entries()).map((entry) => entry.id)).toEqual([DOCUMENT, ACCOUNT]);

		clock.advance(1);
		await erasures.append({ kind: 'document', id: OTHER_DOCUMENT });

		expect((await erasures.entries()).map((entry) => entry.id)).toEqual([ACCOUNT, OTHER_DOCUMENT]);
	});

	it('keeps one entry per identity, with the latest time', async () => {
		const { clock, erasures } = setUp();
		await erasures.append({ kind: 'document', id: DOCUMENT });
		clock.advance(HOUR);
		await erasures.append({ kind: 'document', id: DOCUMENT });

		expect(await erasures.entries()).toEqual([
			{ kind: 'document', id: DOCUMENT, at: new Date('2026-03-01T11:00:00Z') }
		]);
	});

	it('loses no entry when several are appended at once', async () => {
		// A bucket takes a while to answer, so appends that overlap would overwrite each other.
		const files = new FakeFileStore();
		const slowFiles: FileStore = {
			stream: (key) => files.stream(key),
			delete: (key) => files.delete(key),
			put: async (key, bytes) => {
				await new Promise((resolve) => setTimeout(resolve, 20));
				await files.put(key, bytes);
			}
		};
		const erasures = createErasureFile({
			db: database.db,
			files: slowFiles,
			clock: new FakeClock()
		});
		const ids = Array.from(
			{ length: 10 },
			(_, i) => `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`
		);

		await Promise.all(ids.map((id) => erasures.append({ kind: 'document', id })));

		expect((await erasures.entries()).map((entry) => entry.id).sort()).toEqual(ids);
	});
});
