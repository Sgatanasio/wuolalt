// Correcting a Document's details. Its PDF is never replaced (ADR-0003), so a correction carries
// none.
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { AcademicCatalogue } from '../academic-catalogue';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '../../../document-labels';
import {
	checkDetails,
	isDocumentId,
	type DetailsInput,
	type DetailsRefusal,
	type DocumentType
} from './details';
import { enqueueMessage } from './notifications';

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

/** How a Document is classified: what an Administrator may correct. Those left out stay. */
export interface Classification {
	subjectId?: string;
	academicYear?: number;
	documentType?: string;
}

type ClassificationRefusal = 'not-found' | 'unknown-subject' | DetailsRefusal;

interface LockedClassification {
	state: string;
	title: string | null;
	subject_id: string | null;
	academic_year: number | null;
	document_type: string | null;
	contributor_id: string | null;
}

/**
 * Corrects any Document's classification, Contributor or none, as an Administrator: whoever calls
 * it has checked they are one. Changes only what is sent and different, and in the same
 * transaction writes the Contributor a message with the title and what changed.
 */
export async function correctClassification(
	{
		db,
		clock,
		catalogue
	}: CorrectionDependencies & { catalogue: Pick<AcademicCatalogue, 'subject'> },
	documentId: string,
	classification: Classification
): Promise<{ ok: true } | { ok: false; reason: ClassificationRefusal }> {
	if (!isDocumentId(documentId)) return { ok: false, reason: 'not-found' };
	const { academicYear, documentType, subjectId } = classification;
	const checked = checkDetails({ academicYear, documentType }, clock.now());
	if (!checked.ok) return checked;
	const subject = subjectId === undefined ? undefined : await catalogue.subject(subjectId);
	if (subject === null) return { ok: false, reason: 'unknown-subject' };

	return await db.$transaction(async (tx) => {
		const [row] = await tx.$queryRaw<LockedClassification[]>`
			SELECT state, title, subject_id, academic_year, document_type, contributor_id
			FROM document_publishing.document WHERE id = ${documentId}::uuid FOR UPDATE`;
		if (row?.state !== 'published') return { ok: false, reason: 'not-found' } as const;

		const changes: string[] = [];
		if (subject && subject.id !== row.subject_id) changes.push(`Asignatura: ${subject.name}`);
		const year = checked.details.academicYear;
		if (year !== undefined && year !== row.academic_year)
			changes.push(`Curso: ${academicYearLabel(year)}`);
		const type: DocumentType | undefined = checked.details.documentType;
		if (type !== undefined && type !== row.document_type)
			changes.push(`Tipo de documento: ${DOCUMENT_TYPE_LABELS[type]}`);
		if (changes.length === 0) return { ok: true } as const;

		await tx.document.update({
			where: { id: documentId },
			data: { subjectId: subject?.id, academicYear: year, documentType: type }
		});
		if (row.contributor_id !== null)
			await enqueueMessage(
				tx,
				{
					recipientId: row.contributor_id,
					subject: 'Se ha corregido uno de tus documentos de wuolalt',
					body: `Un administrador ha corregido cómo está clasificado tu documento «${row.title}» en wuolalt. Ahora es:\n\n${changes.join('\n')}`
				},
				clock.now()
			);
		return { ok: true } as const;
	});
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
