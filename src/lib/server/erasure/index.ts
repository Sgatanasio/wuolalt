// The erasure file (ADR-0009): a small file in the bucket listing what was erased in the last
// 25 hours, so a restore from a backup can erase it again before the site opens. Withdrawing a
// Document and closing an account append to it; the replay after a restore reads it.
// It holds identities and timestamps only, never content (ADR-0006).
import type { Database } from '../db';
import type { Clock } from '../ports/clock';
import type { FileStore } from '../ports/file-store';

/** Where the erasure file is kept in the file store. */
export const ERASURE_FILE_KEY = 'erasures.json';

/** How long an entry is kept: longer than the oldest backup (23 hours) plus a margin. */
export const ERASURE_FILE_RETENTION_MS = 25 * 60 * 60 * 1000;

/** What was erased: a Withdrawn Document, or a closed account. */
export interface Erasure {
	kind: 'document' | 'account';
	id: string;
}

export interface ErasureEntry extends Erasure {
	/** When it was appended. */
	at: Date;
}

interface StoredFile {
	entries: { kind: Erasure['kind']; id: string; at: string }[];
}

// Appending reads the file and writes it back; this PostgreSQL advisory lock keeps web and
// worker from overwriting each other's entries. The number is arbitrary but fixed.
const LOCK = 46_000_001;

export function createErasureFile({
	db,
	files,
	clock
}: {
	db: Database;
	files: FileStore;
	clock: Clock;
}) {
	async function read(): Promise<StoredFile> {
		const stream = await files.stream(ERASURE_FILE_KEY);
		if (!stream) return { entries: [] };
		return JSON.parse(await new Response(stream).text()) as StoredFile;
	}

	return {
		/**
		 * Adds an identity with the current time, and drops entries older than 25 hours. Appending
		 * the same identity again moves it to now. Call it only after the erasure is committed.
		 */
		async append(erasure: Erasure): Promise<void> {
			await db.$transaction(
				async (tx) => {
					await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK})`;
					const now = clock.now();
					const oldest = now.getTime() - ERASURE_FILE_RETENTION_MS;
					const entries = (await read()).entries.filter(
						(entry) =>
							new Date(entry.at).getTime() >= oldest &&
							!(entry.kind === erasure.kind && entry.id === erasure.id)
					);
					entries.push({ kind: erasure.kind, id: erasure.id, at: now.toISOString() });
					const stored: StoredFile = { entries };
					await files.put(ERASURE_FILE_KEY, new TextEncoder().encode(JSON.stringify(stored)));
				},
				{ timeout: 60_000, maxWait: 60_000 }
			);
		},

		/** Every entry, oldest first. */
		async entries(): Promise<ErasureEntry[]> {
			return (await read()).entries.map((entry) => ({
				kind: entry.kind,
				id: entry.id,
				at: new Date(entry.at)
			}));
		}
	};
}

export type ErasureFile = ReturnType<typeof createErasureFile>;
