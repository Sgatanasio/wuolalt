// Publishing a Document and handing out its PDF.
import { randomUUID } from 'node:crypto';
import type { Database } from '../../db';
import type { Clock } from '../../ports/clock';
import type { FileStore } from '../../ports/file-store';
import type { AcademicCatalogue } from '../academic-catalogue';
import { createDocumentListing, toDocumentState } from './listing';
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

export const DOCUMENT_TYPES = ['notes', 'solved-exam', 'exercises', 'formula-sheet'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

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

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
/** The earliest Academic Year a Document can belong to: 2000–01. */
export const FIRST_ACADEMIC_YEAR = 2000;

type DetailsRefusal =
	| 'title-required'
	| 'title-too-long'
	| 'description-too-long'
	| 'unknown-document-type'
	| 'invalid-academic-year';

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

interface Details {
	title: string;
	description: string | null;
	documentType: DocumentType;
	academicYear: number;
}

/** The details as they are stored, or why they can't be. */
function checkDetails(
	request: PublishRequest,
	now: Date
): { ok: true; details: Details } | { ok: false; reason: DetailsRefusal } {
	const title = request.title.trim();
	const description = request.description.trim();
	if (title.length === 0) return { ok: false, reason: 'title-required' };
	if (title.length > TITLE_MAX_LENGTH) return { ok: false, reason: 'title-too-long' };
	if (description.length > DESCRIPTION_MAX_LENGTH)
		return { ok: false, reason: 'description-too-long' };
	if (!isDocumentType(request.documentType)) return { ok: false, reason: 'unknown-document-type' };
	const year = request.academicYear;
	if (!Number.isInteger(year) || year < FIRST_ACADEMIC_YEAR || year > now.getUTCFullYear())
		return { ok: false, reason: 'invalid-academic-year' };
	return {
		ok: true,
		details: {
			title,
			description: description || null,
			documentType: request.documentType,
			academicYear: year
		}
	};
}

function isDocumentType(value: string): value is DocumentType {
	return (DOCUMENT_TYPES as readonly string[]).includes(value);
}

const IDENTITY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createDocumentPublishing({
	db,
	files,
	clock,
	catalogue
}: DocumentPublishingDependencies) {
	return {
		...createDocumentListing(db),

		/**
		 * Publishes a PDF as a new Document. The same PDF may be published any number of times.
		 * The Subject is checked here and not again: nothing can remove a Subject in the first
		 * version, so it still exists once the Document is Published (ADR-0005).
		 */
		async publish(request: PublishRequest): Promise<PublishResult> {
			if (request.contributorId === null) return { ok: false, reason: 'no-member' };
			if (!request.sharingDeclared) return { ok: false, reason: 'no-sharing-declaration' };
			const now = clock.now();
			const checked = checkDetails(request, now);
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
			if (!IDENTITY.test(id)) return null;
			const row = await db.document.findUnique({ where: { id } });
			return row ? toDocumentState(row) : null;
		},

		/** Withdraws a Document for good (ADR-0001). Only its Contributor may. */
		async withdraw(request: { documentId: string } & Withdrawer): Promise<WithdrawResult> {
			if (!IDENTITY.test(request.documentId)) return { ok: false, reason: 'not-found' };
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
			if (!IDENTITY.test(id)) return null;
			const row = await db.document.findUnique({
				where: { id },
				select: { state: true, fileKey: true }
			});
			return row?.state === 'published' && row.fileKey ? await files.stream(row.fileKey) : null;
		}
	};
}

export type DocumentPublishing = ReturnType<typeof createDocumentPublishing>;
