// What other contexts and the operator need to know about a Member: whether they are an
// Administrator, and where to write to them. Needs only the database.
import type { Database } from '../../db';

const MEMBER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createMemberDirectory(db: Database) {
	return {
		/** Whether this person is an Administrator now. A closed account is not. */
		async isAdministrator(memberId: string): Promise<boolean> {
			if (!MEMBER_ID.test(memberId)) return false;
			const member = await db.member.findUnique({
				where: { id: memberId },
				select: { isAdministrator: true }
			});
			return member?.isAdministrator ?? false;
		},

		/** The Member's email address, or `null` when the account no longer exists. */
		async emailOf(memberId: string): Promise<string | null> {
			if (!MEMBER_ID.test(memberId)) return null;
			const member = await db.member.findUnique({
				where: { id: memberId },
				select: { email: true }
			});
			return member?.email ?? null;
		},

		/**
		 * Makes the Member with this address an Administrator, for the operator's script. `false`
		 * when no open account has the address.
		 */
		async appointAdministrator(email: string): Promise<boolean> {
			const { count } = await db.member.updateMany({
				where: { email: email.trim().toLowerCase() },
				data: { isAdministrator: true }
			});
			return count === 1;
		}
	};
}

export type MemberDirectory = ReturnType<typeof createMemberDirectory>;
