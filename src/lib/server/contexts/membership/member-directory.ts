// What other contexts and the operator need to know about a Member: whether they are an
// Administrator, and where to write to them. Needs only the database.
import type { Database } from '../../db';
import { isUuid } from '../../uuid';

export function createMemberDirectory(db: Database) {
	return {
		/** Whether this person is an Administrator now. A closed account is not. */
		async isAdministrator(memberId: string): Promise<boolean> {
			if (!isUuid(memberId)) return false;
			const member = await db.member.findUnique({
				where: { id: memberId },
				select: { isAdministrator: true }
			});
			return member?.isAdministrator ?? false;
		},

		/** The Member's email address, or `null` when the account no longer exists. */
		async emailOf(memberId: string): Promise<string | null> {
			if (!isUuid(memberId)) return null;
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
			return await setAdministrator(db, email, true);
		},

		/**
		 * Makes the Member with this address no longer an Administrator, for the operator's script.
		 * `false` when no open account has the address.
		 */
		async revokeAdministrator(email: string): Promise<boolean> {
			return await setAdministrator(db, email, false);
		}
	};
}

async function setAdministrator(db: Database, email: string, isAdministrator: boolean) {
	const { count } = await db.member.updateMany({
		where: { email: email.trim().toLowerCase() },
		data: { isAdministrator }
	});
	return count === 1;
}

export type MemberDirectory = ReturnType<typeof createMemberDirectory>;
