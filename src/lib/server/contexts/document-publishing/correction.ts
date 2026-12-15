// Correcting a Document's details. Its PDF is never replaced (ADR-0003), so a correction carries
// none.
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { AcademicCatalogue } from '../academic-catalogue';
import { checkDetails, isDocumentId, type DetailsInput, type DetailsRefusal } from './details';

/** The details to change. Those left out stay as they are. */
export interface Correction extends DetailsInput {
	subjectId?: string;
}

/** Who is correcting: the signed-in Member, or `null` when nobody is signed in. */
export interface Corrector {
	contributorId: string | null;
}

export type CorrectionRefusal = 'no-member' | 'not-found' | 'unknown-subject' | DetailsRefusal;

export type CorrectionResult = { ok: true } | { ok: false; reason: CorrectionRefusal };

export interface CorrectionDependencies {
	db: Database;
	clock: Clock;
	catalogue: Pick<AcademicCatalogue, 'subjectExists'>;
}

export function createCorrection({ db, clock, catalogue }: CorrectionDependencies) {
	return {
		/**
		 * Changes only the details sent, each in one write, so when two corrections change the same
		 * detail the later one wins and neither undoes the other's other details. A Contributor can
		 * correct only their own Document; any other answers `not-found`, so nothing is given away.
		 */
		async correct(
			documentId: string,
			corrector: Corrector,
			correction: Correction
		): Promise<CorrectionResult> {
			if (corrector.contributorId === null) return { ok: false, reason: 'no-member' };
			if (!isDocumentId(documentId)) return { ok: false, reason: 'not-found' };
			const checked = checkDetails(correction, clock.now());
			if (!checked.ok) return checked;
			if (
				correction.subjectId !== undefined &&
				!(await catalogue.subjectExists(correction.subjectId))
			)
				return { ok: false, reason: 'unknown-subject' };

			const { count } = await db.document.updateMany({
				where: { id: documentId, state: 'published', contributorId: corrector.contributorId },
				data: { ...checked.details, subjectId: correction.subjectId }
			});
			return count === 1 ? { ok: true } : { ok: false, reason: 'not-found' };
		}
	};
}
