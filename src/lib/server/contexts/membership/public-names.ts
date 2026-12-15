// Public Names, for the other contexts' re-read passes (ADR-0008).
import type { Database } from '../../db';

export function createPublicNames(db: Database) {
	return {
		/**
		 * The Public Name of each of these Members whose account is open now. A closed account, or an
		 * identity that never was a Member, is left out.
		 */
		async publicNamesOf(memberIds: readonly string[]): Promise<Map<string, string>> {
			const members = await db.member.findMany({
				where: { id: { in: [...new Set(memberIds)] } },
				select: { id: true, publicName: true }
			});
			return new Map(members.map((member) => [member.id, member.publicName]));
		}
	};
}

export type PublicNames = ReturnType<typeof createPublicNames>;
