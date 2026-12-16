// Whether accounts are open, for the other contexts' re-read passes (ADR-0008).
import type { Database } from '../../db';

export function createOpenAccounts(db: Database) {
	return {
		/** Which of these identities belong to an account that is open now. */
		async openOf(memberIds: readonly string[]): Promise<Set<string>> {
			const members = await db.member.findMany({
				where: { id: { in: [...new Set(memberIds)] } },
				select: { id: true }
			});
			return new Set(members.map((member) => member.id));
		}
	};
}

export type OpenAccounts = ReturnType<typeof createOpenAccounts>;
