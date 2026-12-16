// Closing an account (ADR-0004). The account, its sessions and its codes go in one transaction,
// so it takes effect at once: the person can't act any more and their Public Name is free.
// What it left outside the database is erased after the commit: its identity goes into the
// erasure file (ADR-0009) and the email service is asked to erase the address's logs
// (ADR-0007). Either may fail; the worker's pass retries them (`finishClosures`).
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';
import type { Mail } from '../../ports/mail';
import { createErasureFile } from '../../erasure';

export interface ClosingDependencies {
	db: Database;
	mail: Mail;
	clock: Clock;
	files: FileStore;
}

export type CloseAccountResult = { ok: true } | { ok: false; reason: 'not-found' };

/**
 * How long the address of a closed account is kept to retry erasing the email service's logs.
 * After that it is erased anyway, and the pass keeps failing until then so the operator hears.
 */
export const LOG_ERASURE_RETRY_MS = 24 * 60 * 60 * 1000;

export async function closeAccount(
	dependencies: ClosingDependencies,
	memberId: string
): Promise<CloseAccountResult> {
	const { db, clock } = dependencies;
	const closed = await db.$transaction(async (tx) => {
		const [member] = await tx.$queryRaw<{ email: string }[]>`
			SELECT email FROM membership.member WHERE id = ${memberId}::uuid FOR UPDATE`;
		if (!member) return false;
		await tx.session.deleteMany({ where: { memberId } });
		await tx.signInCode.deleteMany({ where: { email: member.email } });
		await tx.member.delete({ where: { id: memberId } });
		await tx.unfinishedClosure.create({
			data: { memberId, email: member.email, closedAt: clock.now() }
		});
		return true;
	});
	if (!closed) return { ok: false, reason: 'not-found' };
	// The account is closed. Whatever fails now is left for the worker's next pass.
	await finishClosure(dependencies, memberId).catch(() => {
		console.error('closing: erasure left for the worker');
	});
	return { ok: true };
}

async function finishClosure(dependencies: ClosingDependencies, memberId: string) {
	const { db, mail, clock } = dependencies;
	const closure = await db.unfinishedClosure.findUnique({ where: { memberId } });
	if (!closure) return;
	let failed = false;
	if (!closure.recorded) {
		try {
			await createErasureFile(dependencies).append({ kind: 'account', id: memberId });
			await db.unfinishedClosure.update({ where: { memberId }, data: { recorded: true } });
		} catch {
			failed = true;
		}
	}
	if (closure.email !== null) {
		try {
			await mail.eraseLogsFor(closure.email);
			await db.unfinishedClosure.update({ where: { memberId }, data: { email: null } });
		} catch {
			failed = true;
			const deadline = closure.closedAt.getTime() + LOG_ERASURE_RETRY_MS;
			// The address isn't kept past the bound, even though the logs may remain.
			if (clock.now().getTime() >= deadline)
				await db.unfinishedClosure.update({ where: { memberId }, data: { email: null } });
		}
	}
	await db.unfinishedClosure.deleteMany({ where: { memberId, recorded: true, email: null } });
	if (failed) throw new Error('a closure could not be finished');
}

/**
 * Finishes what closures left unfinished. Tries each one, then fails if any failed, so the
 * worker raises an alert.
 */
export async function finishClosures(dependencies: ClosingDependencies): Promise<void> {
	const pending = await dependencies.db.unfinishedClosure.findMany({ select: { memberId: true } });
	const results = await Promise.allSettled(
		pending.map(({ memberId }) => finishClosure(dependencies, memberId))
	);
	if (results.some((result) => result.status === 'rejected'))
		throw new Error('some closures could not be finished');
}
