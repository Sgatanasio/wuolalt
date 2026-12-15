// Withdrawing a Document: final, and it erases the Document (ADR-0001). The details go in the
// same transaction that makes it Withdrawn, so the link and the PDF stop at once.
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';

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
	if (result.ok) await finishErasure(dependencies, documentId);
	return result;
}

/**
 * Erases what a Withdrawn Document left outside its row: its PDF. The row keeps its file key
 * until this is done, so a failure here is retried by `finishErasures`.
 */
async function finishErasure({ db, files }: WithdrawalDependencies, documentId: string) {
	const row = await db.document.findUnique({ where: { id: documentId } });
	if (row?.state !== 'withdrawn' || row.fileKey === null) return;
	await files.delete(row.fileKey);
	await db.document.update({ where: { id: documentId }, data: { fileKey: null } });
}
