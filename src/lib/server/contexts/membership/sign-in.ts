// Opening an account and signing in with a one-time code sent by email.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { Mail } from '../../ports/mail';
import type { FileStore } from '../../ports/file-store';
import { closeAccount, finishClosures, type CloseAccountResult } from './closing';

export interface MembershipDependencies {
	db: Database;
	mail: Mail;
	clock: Clock;
	/** Where the erasure file is kept, for closing an account. */
	files: FileStore;
}

export const SESSION_DAYS = 30;
const CODE_MINUTES = 10;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CODES_PER_ADDRESS_AN_HOUR = 3;
const CODES_PER_IP_AN_HOUR = 10;
/** Wrong codes allowed before the address's code stops working, so a code can't be guessed. */
const WRONG_CODES_ALLOWED = 5;

export type RequestCodeResult =
	{ ok: true } | { ok: false; reason: 'not-uco' | 'rate-limited' | 'mail-failed' };

export interface Session {
	/** The secret to keep in the cookie. Only its hash is stored. */
	token: string;
	expiresAt: Date;
}

export type SignInResult =
	| { ok: true; session: Session }
	| {
			ok: false;
			reason: 'invalid-code' | 'public-name-required' | 'public-name-invalid' | 'public-name-taken';
	  };

export const PUBLIC_NAME_MAX_LENGTH = 40;

export interface Member {
	id: string;
	publicName: string;
	isAdministrator: boolean;
}

function hash(value: string): string {
	return createHash('sha256').update(value).digest('hex');
}

/** The address as it is stored: trimmed and in lower case. */
function normalise(email: string): string {
	return email.trim().toLowerCase();
}

function isUcoAddress(email: string): boolean {
	return /^[^\s@]+@uco\.es$/.test(email);
}

function isValidPublicName(publicName: string): boolean {
	return publicName.length > 0 && publicName.length <= PUBLIC_NAME_MAX_LENGTH;
}

/** A Prisma unique-constraint violation (P2002). */
function isUniqueViolation(error: unknown): boolean {
	return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

function codeHash(email: string, code: string): string {
	return hash(`${email}:${code}`);
}

function isMemberId(value: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function createMembership({ db, mail, clock, files }: MembershipDependencies) {
	return {
		/** Emails a one-time sign-in code to an `@uco.es` address. */
		async requestCode(request: { email: string; ip: string }): Promise<RequestCodeResult> {
			const email = normalise(request.email);
			if (!isUcoAddress(email)) return { ok: false, reason: 'not-uco' };

			const now = clock.now();
			const anHourAgo = new Date(now.getTime() - HOUR);
			const emailHash = hash(email);
			const ipHash = hash(request.ip);
			await db.codeRequest.deleteMany({ where: { requestedAt: { lte: anHourAgo } } });
			await db.signInCode.deleteMany({ where: { expiresAt: { lte: now } } });
			const [forAddress, forIp] = await Promise.all([
				db.codeRequest.count({ where: { emailHash } }),
				db.codeRequest.count({ where: { ipHash } })
			]);
			if (forAddress >= CODES_PER_ADDRESS_AN_HOUR || forIp >= CODES_PER_IP_AN_HOUR) {
				return { ok: false, reason: 'rate-limited' };
			}

			// A new code replaces any earlier one for the address.
			const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
			const [, stored, requested] = await db.$transaction([
				db.signInCode.deleteMany({ where: { email } }),
				db.signInCode.create({
					data: {
						email,
						codeHash: codeHash(email, code),
						expiresAt: new Date(now.getTime() + CODE_MINUTES * MINUTE)
					}
				}),
				db.codeRequest.create({ data: { emailHash, ipHash, requestedAt: now } })
			]);

			try {
				await mail.send({
					to: email,
					subject: `Tu código para entrar en Heylenn: ${code}`,
					text: `Tu código para entrar en Heylenn es ${code}.\n\nCaduca en ${CODE_MINUTES} minutos y solo sirve una vez. Si no lo has pedido tú, ignora este mensaje.`
				});
			} catch {
				// A code that never arrived neither works nor counts towards the limits.
				await db.$transaction([
					db.signInCode.deleteMany({ where: { id: stored.id } }),
					db.codeRequest.deleteMany({ where: { id: requested.id } })
				]);
				return { ok: false, reason: 'mail-failed' };
			}
			return { ok: true };
		},

		/** Exchanges a code for a session, opening the account with `publicName` the first time. */
		async signIn(attempt: {
			email: string;
			code: string;
			publicName?: string;
		}): Promise<SignInResult> {
			const email = normalise(attempt.email);
			const now = clock.now();
			const found = await db.signInCode.findFirst({
				where: { email, expiresAt: { gt: now }, attempts: { lt: WRONG_CODES_ALLOWED } }
			});
			if (!found) return { ok: false, reason: 'invalid-code' };
			if (found.codeHash !== codeHash(email, attempt.code.trim())) {
				await db.signInCode.updateMany({
					where: { id: found.id },
					data: { attempts: { increment: 1 } }
				});
				return { ok: false, reason: 'invalid-code' };
			}

			const existing = await db.member.findUnique({ where: { email } });
			let memberId = existing?.id;
			if (!memberId) {
				const publicName = attempt.publicName?.trim();
				if (publicName === undefined) return { ok: false, reason: 'public-name-required' };
				if (!isValidPublicName(publicName)) return { ok: false, reason: 'public-name-invalid' };
				try {
					const created = await db.member.create({
						data: { email, publicName, publicNameKey: publicName.toLowerCase(), createdAt: now }
					});
					memberId = created.id;
				} catch (error) {
					if (isUniqueViolation(error)) return { ok: false, reason: 'public-name-taken' };
					throw error;
				}
			}

			const token = randomBytes(32).toString('base64url');
			const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY);
			// Erasing the code and opening the session together means a code used twice at once
			// opens only one session.
			return await db.$transaction(async (tx): Promise<SignInResult> => {
				const used = await tx.signInCode.deleteMany({ where: { id: found.id } });
				if (used.count === 0) return { ok: false, reason: 'invalid-code' };
				await tx.session.deleteMany({ where: { expiresAt: { lte: now } } });
				await tx.session.create({ data: { tokenHash: hash(token), memberId, expiresAt } });
				return { ok: true, session: { token, expiresAt } };
			});
		},

		/** Ends the session. Ending one that doesn't exist is not an error. */
		async signOut(token: string): Promise<void> {
			await db.session.deleteMany({ where: { tokenHash: hash(token) } });
		},

		/** The Public Name of the Member with this identity, or `null` if there is no such account. */
		async publicNameOf(memberId: string): Promise<string | null> {
			if (!isMemberId(memberId)) return null;
			const member = await db.member.findUnique({
				where: { id: memberId },
				select: { publicName: true }
			});
			return member?.publicName ?? null;
		},

		/** Whether the account with this identity is open now. */
		async accountExists(memberId: string): Promise<boolean> {
			if (!isMemberId(memberId)) return false;
			return (await db.member.count({ where: { id: memberId } })) > 0;
		},

		/**
		 * Closes the account at once (ADR-0004): it, its sessions and its codes are deleted
		 * together, and its Public Name is free. Its identity is added to the erasure file and the
		 * email service is asked to erase the address's logs, now or by the worker's next pass.
		 */
		async closeAccount(memberId: string): Promise<CloseAccountResult> {
			if (!isMemberId(memberId)) return { ok: false, reason: 'not-found' };
			return await closeAccount({ db, mail, clock, files }, memberId);
		},

		/** Retries what closures couldn't erase at once. The worker runs it each pass. */
		async finishClosures(): Promise<void> {
			await finishClosures({ db, mail, clock, files });
		},

		/** The Member signed in with this session token, or `null` if it is unknown or expired. */
		async memberForSession(token: string): Promise<Member | null> {
			const session = await db.session.findUnique({
				where: { tokenHash: hash(token) },
				include: { member: true }
			});
			if (!session || session.expiresAt <= clock.now()) return null;
			const { id, publicName, isAdministrator } = session.member;
			return { id, publicName, isAdministrator };
		}
	};
}

export type Membership = ReturnType<typeof createMembership>;
