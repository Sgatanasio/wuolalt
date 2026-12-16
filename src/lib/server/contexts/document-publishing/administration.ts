// What an Administrator does to any Document: withdraw it with a reason, and correct how it is
// classified. Each tells the Contributor through a pending message (./notifications.ts).
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';
import type { AcademicCatalogue } from '../academic-catalogue';
import type { MemberDirectory } from '../membership';
import { correctClassification, type Classification } from './correction';
import { isDocumentId, type DetailsRefusal } from './details';
import { withdrawDocument, type WithdrawalRefusal } from './withdrawal';

export interface AdministrationDependencies {
	db: Database;
	files: FileStore;
	clock: Clock;
	catalogue: Pick<AcademicCatalogue, 'subjectExists' | 'subject'>;
	members: Pick<MemberDirectory, 'isAdministrator'>;
}

export type AdministratorWithdrawalRefusal =
	'not-administrator' | 'reason-required' | 'reason-too-long' | WithdrawalRefusal;

export type ReclassificationRefusal =
	'not-administrator' | 'not-found' | 'unknown-subject' | DetailsRefusal;

export const WITHDRAWAL_REASON_MAX_LENGTH = 2000;

export function createAdministration(dependencies: AdministrationDependencies) {
	const { db, members } = dependencies;
	return {
		/** Withdraws any Document for good (ADR-0001), with a reason only Administrators see. */
		async withdraw(request: {
			administratorId: string;
			documentId: string;
			reason: string;
		}): Promise<{ ok: true } | { ok: false; reason: AdministratorWithdrawalRefusal }> {
			if (!(await members.isAdministrator(request.administratorId)))
				return { ok: false, reason: 'not-administrator' };
			const reason = request.reason.trim();
			if (reason.length === 0) return { ok: false, reason: 'reason-required' };
			if (reason.length > WITHDRAWAL_REASON_MAX_LENGTH)
				return { ok: false, reason: 'reason-too-long' };
			if (!isDocumentId(request.documentId)) return { ok: false, reason: 'not-found' };
			return await withdrawDocument(dependencies, request.documentId, {
				administratorId: request.administratorId,
				reason
			});
		},

		/** Corrects any Document's Subject, Academic Year or Document Type. */
		async correct(request: {
			administratorId: string;
			documentId: string;
			classification: Classification;
		}): Promise<{ ok: true } | { ok: false; reason: ReclassificationRefusal }> {
			if (!(await members.isAdministrator(request.administratorId)))
				return { ok: false, reason: 'not-administrator' };
			return await correctClassification(dependencies, request.documentId, request.classification);
		},

		/**
		 * Why an Administrator withdrew a Document, for Administrators only: `null` for anyone else,
		 * and when it wasn't withdrawn by an Administrator.
		 */
		async withdrawalReason(administratorId: string, documentId: string): Promise<string | null> {
			if (!isDocumentId(documentId) || !(await members.isAdministrator(administratorId)))
				return null;
			const row = await db.document.findUnique({
				where: { id: documentId },
				select: { withdrawalReason: true }
			});
			return row?.withdrawalReason ?? null;
		}
	};
}

export type Administration = ReturnType<typeof createAdministration>;
