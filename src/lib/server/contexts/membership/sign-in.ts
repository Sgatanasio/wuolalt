// Opening an account and signing in with a one-time code sent by email.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { Mail } from '../../ports/mail';

export interface MembershipDependencies {
	db: Database;
	mail: Mail;
	clock: Clock;
}

export const SESSION_DAYS = 30;
const CODE_MINUTES = 10;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type RequestCodeResult = { ok: true } | { ok: false; reason: 'not-uco' };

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

export function createMembership({ db, mail, clock }: MembershipDependencies) {
	return {
		/** Emails a one-time sign-in code to an `@uco.es` address. */
		async requestCode(request: { email: string; ip: string }): Promise<RequestCodeResult> {
			const email = normalise(request.email);
			if (!isUcoAddress(email)) return { ok: false, reason: 'not-uco' };

			const now = clock.now();
			const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
			await db.signInCode.create({
				data: {
					email,
					codeHash: codeHash(email, code),
					expiresAt: new Date(now.getTime() + CODE_MINUTES * MINUTE)
				}
			});
			await mail.send({
				to: email,
				subject: `Tu código para entrar en wuolalt: ${code}`,
				text: `Tu código para entrar en wuolalt es ${code}.\n\nCaduca en ${CODE_MINUTES} minutos y solo sirve una vez. Si no lo has pedido tú, ignora este mensaje.`
			});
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
				where: { email, codeHash: codeHash(email, attempt.code.trim()), expiresAt: { gt: now } }
			});
			if (!found) return { ok: false, reason: 'invalid-code' };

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
				await tx.session.create({ data: { tokenHash: hash(token), memberId, expiresAt } });
				return { ok: true, session: { token, expiresAt } };
			});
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
