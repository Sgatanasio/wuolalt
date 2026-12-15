// Messages to a Contributor about an Administrator's action (docs/context-map.md). Each is
// written in the same transaction as the action and sent later by the worker's sending pass, so
// a mail failure never undoes or delays the action.
import { randomUUID } from 'node:crypto';
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { Mail } from '../../ports/mail';
import type { MemberDirectory } from '../membership';

/** A message is dropped and erased if it couldn't be sent within this long. */
const KEEP_FOR_MS = 24 * 60 * 60_000;

type Transaction = Parameters<Parameters<Database['$transaction']>[0]>[0];

export interface Message {
	/** The Contributor's identity. */
	recipientId: string;
	subject: string;
	body: string;
}

/** Writes a message to send, inside the transaction of the action it is about. */
export async function enqueueMessage(tx: Transaction, message: Message, now: Date) {
	await tx.pendingMessage.create({ data: { id: randomUUID(), ...message, createdAt: now } });
}

export interface NotificationsDependencies {
	db: Database;
	mail: Mail;
	clock: Clock;
	members: Pick<MemberDirectory, 'emailOf'>;
}

export function createNotifications({ db, mail, clock, members }: NotificationsDependencies) {
	return {
		/**
		 * Sends what is pending and deletes what was sent. Drops a message whose recipient's account
		 * has closed, and one older than 24 hours. A message that fails stays for the next pass;
		 * the pass fails at the end if any did, so the worker raises an alert.
		 */
		async runPass(): Promise<void> {
			const tooOld = new Date(clock.now().getTime() - KEEP_FOR_MS);
			await db.pendingMessage.deleteMany({ where: { createdAt: { lte: tooOld } } });
			const pending = await db.pendingMessage.findMany({ orderBy: { createdAt: 'asc' } });
			let failed = false;
			for (const message of pending) {
				const to = await members.emailOf(message.recipientId);
				if (to !== null) {
					try {
						await mail.send({ to, subject: message.subject, text: message.body });
					} catch {
						failed = true;
						continue;
					}
				}
				await db.pendingMessage.deleteMany({ where: { id: message.id } });
			}
			if (failed) throw new Error('some messages could not be sent');
		}
	};
}
