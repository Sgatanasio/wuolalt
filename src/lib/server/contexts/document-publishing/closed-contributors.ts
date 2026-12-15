// Account Closed, as Document Publishing notices it (ADR-0004, ADR-0008): a re-read pass clears
// the Contributor of every Published Document whose account no longer exists. Nothing records
// whose they were. It reads only the present, so a Document Published as its Contributor's
// account closes is cleared too, by this pass or the next.
import type { Database } from '../../db';

/** Membership's answer to "which of these accounts are open now?". */
export interface AccountSource {
	openOf(memberIds: readonly string[]): Promise<Set<string>>;
}

export function createContributorPass({ db, accounts }: { db: Database; accounts: AccountSource }) {
	return {
		/** Clears the Contributor of Documents whose account has closed. Idempotent. */
		async runPass(): Promise<void> {
			const contributors = await db.document.findMany({
				where: { state: 'published', contributorId: { not: null } },
				distinct: ['contributorId'],
				select: { contributorId: true }
			});
			const ids = contributors.map(({ contributorId }) => contributorId!);
			if (ids.length === 0) return;
			const open = await accounts.openOf(ids);
			const closed = ids.filter((id) => !open.has(id));
			if (closed.length === 0) return;
			// An account never reopens under the same identity, so clearing on a slightly old
			// answer is still right.
			await db.document.updateMany({
				where: { state: 'published', contributorId: { in: closed } },
				data: { contributorId: null }
			});
		}
	};
}

export type ContributorPass = ReturnType<typeof createContributorPass>;
