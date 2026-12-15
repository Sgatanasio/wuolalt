// Withdrawing a Document: final, and it erases the Document (ADR-0001). The details go in the
// same transaction that makes it Withdrawn, so the link and the PDF stop at once.
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';
import { createErasureFile } from '../../erasure';

export interface WithdrawalDependencies {
	db: Database;
	files: FileStore;
	clock: Clock;
}

export type WithdrawalRefusal = 'not-found' | 'not-contributor' | 'already-withdrawn';

export type WithdrawResult = { ok: true } | { ok: false; reason: WithdrawalRefusal };

/** Who is withdrawing: the Contributor, or (ticket #48) an Administrator with a reason. */
export type Withdrawer = { contributorId: string };

interface LockedDocument {
	state: string;
	contributor_id: string | null;
}

/**
 * Erases a Document's details and makes it Withdrawn. The row is locked first, so a correction
 * waiting on it finds it Withdrawn and is refused, and two withdrawals can't both succeed.
 */
export async function withdrawDocument(
	dependencies: WithdrawalDependencies,
	documentId: string,
	by: Withdrawer
): Promise<WithdrawResult> {
	const { db, clock } = dependencies;
	const result = await db.$transaction(async (tx): Promise<WithdrawResult> => {
		const [row] = await tx.$queryRaw<LockedDocument[]>`
			SELECT state, contributor_id FROM document_publishing.document
			WHERE id = ${documentId}::uuid FOR UPDATE`;
		if (!row) return { ok: false, reason: 'not-found' };
		if (row.state === 'withdrawn') return { ok: false, reason: 'already-withdrawn' };
		if (row.contributor_id !== by.contributorId) return { ok: false, reason: 'not-contributor' };

		await tx.document.update({
			where: { id: documentId },
			data: {
				state: 'withdrawn',
				withdrawnAt: clock.now(),
				withdrawalReason: null,
				title: null,
				description: null,
				subjectId: null,
				academicYear: null,
				documentType: null,
				contributorId: null,
				publishedAt: null
			}
		});
		return { ok: true };
	});
	if (result.ok) {
		// The withdrawal has taken effect. If the bucket can't be reached now, the worker's
		// next pass finishes the erasure (`finishErasures`).
		await finishErasure(dependencies, documentId).catch(() => {
			console.error('withdrawal: erasure left for the worker');
		});
	}
	return result;
}

/**
 * Erases what a Withdrawn Document left outside its row: it records the identity in the
 * erasure file (ADR-0009), then erases the PDF. The row keeps its file key until both are
 * done, so a failure is retried, and a late one is visible.
 */
async function finishErasure(dependencies: WithdrawalDependencies, documentId: string) {
	const { db, files } = dependencies;
	const row = await db.document.findUnique({ where: { id: documentId } });
	if (row?.state !== 'withdrawn' || row.fileKey === null) return;
	await createErasureFile(dependencies).append({ kind: 'document', id: documentId });
	await files.delete(row.fileKey);
	await db.document.update({ where: { id: documentId }, data: { fileKey: null } });
}

/**
 * Finishes every erasure a withdrawal left unfinished. Tries each one, then fails if any
 * failed, so the worker raises an alert.
 */
export async function finishErasures(dependencies: WithdrawalDependencies): Promise<void> {
	const pending = await dependencies.db.document.findMany({
		where: { state: 'withdrawn', fileKey: { not: null } },
		select: { id: true }
	});
	const results = await Promise.allSettled(
		pending.map(({ id }) => finishErasure(dependencies, id))
	);
	if (results.some((result) => result.status === 'rejected'))
		throw new Error('some erasures could not be finished');
}
