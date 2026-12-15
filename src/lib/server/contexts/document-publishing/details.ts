// A Document's details as they are stored, and the rules they meet whether published or corrected.

const IDENTITY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether this could be a Document's identity, so the database is not asked for one that can't. */
export function isDocumentId(id: string): boolean {
	return IDENTITY.test(id);
}

export const DOCUMENT_TYPES = ['notes', 'solved-exam', 'exercises', 'formula-sheet'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
/** The earliest Academic Year a Document can belong to: 2000–01. */
export const FIRST_ACADEMIC_YEAR = 2000;

export type DetailsRefusal =
	| 'title-required'
	| 'title-too-long'
	| 'description-too-long'
	| 'unknown-document-type'
	| 'invalid-academic-year';

/** The details a person writes, as they are sent. Any of them may be left out. */
export interface DetailsInput {
	title?: string;
	description?: string;
	/** The year the Academic Year starts in: 2025 is 2025–26. */
	academicYear?: number;
	documentType?: string;
}

/** The same details as they are stored: trimmed, and a blank description as none. */
export interface Details {
	title?: string;
	description?: string | null;
	academicYear?: number;
	documentType?: DocumentType;
}

/** Checks the details sent and gives them as they are stored, leaving out those not sent. */
export function checkDetails(
	input: DetailsInput,
	now: Date
): { ok: true; details: Details } | { ok: false; reason: DetailsRefusal } {
	const details: Details = {};
	if (input.title !== undefined) {
		const title = input.title.trim();
		if (title.length === 0) return { ok: false, reason: 'title-required' };
		if (title.length > TITLE_MAX_LENGTH) return { ok: false, reason: 'title-too-long' };
		details.title = title;
	}
	if (input.description !== undefined) {
		const description = input.description.trim();
		if (description.length > DESCRIPTION_MAX_LENGTH)
			return { ok: false, reason: 'description-too-long' };
		details.description = description || null;
	}
	if (input.documentType !== undefined) {
		if (!isDocumentType(input.documentType)) return { ok: false, reason: 'unknown-document-type' };
		details.documentType = input.documentType;
	}
	if (input.academicYear !== undefined) {
		const year = input.academicYear;
		if (!Number.isInteger(year) || year < FIRST_ACADEMIC_YEAR || year > now.getUTCFullYear())
			return { ok: false, reason: 'invalid-academic-year' };
		details.academicYear = year;
	}
	return { ok: true, details };
}

function isDocumentType(value: string): value is DocumentType {
	return (DOCUMENT_TYPES as readonly string[]).includes(value);
}

/** Like `checkDetails`, for when every detail is sent, as in publishing. */
export function checkAllDetails(
	input: Required<DetailsInput>,
	now: Date
): { ok: true; details: Required<Details> } | { ok: false; reason: DetailsRefusal } {
	const checked = checkDetails(input, now);
	// Every detail sent gives every detail stored.
	return checked.ok ? { ok: true, details: checked.details as Required<Details> } : checked;
}
