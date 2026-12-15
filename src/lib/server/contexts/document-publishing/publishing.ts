// Publishing a Document and handing out its PDF.
import { randomUUID } from 'node:crypto';
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';
import type { AcademicCatalogue } from '../academic-catalogue';
import { createCorrection } from './correction';
import { createDocumentListing, toDocumentState } from './listing';
import { checkAllDetails, isDocumentId, type DetailsRefusal, type DocumentType } from './details';
import { preparePdf, type PdfRefusal } from './pdf';
import {
	finishErasures,
	withdrawDocument,
	type Withdrawer,
	type WithdrawResult
} from './withdrawal';

export interface DocumentPublishingDependencies {
	db: Database;
	files: FileStore;
	clock: Clock;
	catalogue: Pick<AcademicCatalogue, 'subjectExists'>;
}

export interface PublishRequest {
	/** The signed-in Member, or `null` when nobody is signed in. */
	contributorId: string | null;
	/** That the Member declared they are allowed to share the content. It is not stored. */
	sharingDeclared: boolean;
	pdf: Uint8Array;
	title: string;
	description: string;
	subjectId: string;
	/** The year the Academic Year starts in: 2025 is 2025–26. */
	academicYear: number;
	documentType: string;
}

export type PublishRefusal =
	'no-member' | 'no-sharing-declaration' | 'unknown-subject' | DetailsRefusal | PdfRefusal;

export type PublishResult =
	{ ok: true; documentId: string } | { ok: false; reason: PublishRefusal };

/** A Published Document's details. */
export interface PublishedDocument {
	state: 'published';
	id: string;
	title: string;
	description: string | null;
	subjectId: string;
	academicYear: number;
	documentType: DocumentType;
	/** `null` once the Contributor has closed their account. */
	contributorId: string | null;
	publishedAt: Date;
}

/** A Withdrawn Document keeps nothing but its identity and when it was withdrawn. */
export interface WithdrawnDocument {
	state: 'withdrawn';
	id: string;
	withdrawnAt: Date;
}

export type DocumentState = PublishedDocument | WithdrawnDocument;

export function createDocumentPublishing({
	db,
	files,
	clock,
	catalogue
}: DocumentPublishingDependencies) {
	return {
		...createDocumentListing(db),
		...createCorrection({ db, clock, catalogue }),

		/**
		 * Publishes a PDF as a new Document. The same PDF may be published any number of times.
		 * The Subject is checked here and not again: nothing can remove a Subject in the first
		 * version, so it still exists once the Document is Published (ADR-0005).
		 */
		async publish(request: PublishRequest): Promise<PublishResult> {
			if (request.contributorId === null) return { ok: false, reason: 'no-member' };
			if (!request.sharingDeclared) return { ok: false, reason: 'no-sharing-declaration' };
			const now = clock.now();
			const checked = checkAllDetails(request, now);
			if (!checked.ok) return checked;
			if (!(await catalogue.subjectExists(request.subjectId)))
				return { ok: false, reason: 'unknown-subject' };
			const prepared = await preparePdf(request.pdf);
			if (!prepared.ok) return prepared;

			const id = randomUUID();
			const fileKey = `documents/${id}.pdf`;
			await files.put(fileKey, prepared.pdf);
			try {
				await db.document.create({
					data: {
						id,
						fileKey,
						...checked.details,
						subjectId: request.subjectId,
						contributorId: request.contributorId,
						publishedAt: now
					}
				});
			} catch (error) {
				// A PDF whose Document was never Published is not part of the model.
				await files.delete(fileKey);
				throw error;
			}
			return { ok: true, documentId: id };
		},

		/** A Document's current state, or `null` when there is no such Document. */
		async document(id: string): Promise<DocumentState | null> {
			if (!isDocumentId(id)) return null;
			const row = await db.document.findUnique({ where: { id } });
			return row ? toDocumentState(row) : null;
		},

		/** Withdraws a Document for good (ADR-0001). Only its Contributor may. */
		async withdraw(request: { documentId: string } & Withdrawer): Promise<WithdrawResult> {
			if (!isDocumentId(request.documentId)) return { ok: false, reason: 'not-found' };
			return await withdrawDocument({ db, files, clock }, request.documentId, {
				contributorId: request.contributorId
			});
		},

		/** Erases the PDFs that withdrawals couldn't erase at once. The worker runs it each pass. */
		async finishErasures(): Promise<void> {
			await finishErasures({ db, files, clock });
		},

		/** A Published Document's PDF to stream, or `null` when it isn't Published. */
		async openPdf(id: string): Promise<ReadableStream<Uint8Array> | null> {
			if (!isDocumentId(id)) return null;
			const row = await db.document.findUnique({
				where: { id },
				select: { state: true, fileKey: true }
			});
			return row?.state === 'published' && row.fileKey ? await files.stream(row.fileKey) : null;
		}
	};
}

export type DocumentPublishing = ReturnType<typeof createDocumentPublishing>;
