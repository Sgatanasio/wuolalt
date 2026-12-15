// Reading Documents, for the routes and for the other contexts' re-read passes (ADR-0008).
import type { Database } from '../../db';
import type { DocumentState, DocumentType, PublishedDocument } from './publishing';

type DocumentRow = Awaited<ReturnType<Database['document']['findFirstOrThrow']>>;

/** A row as the state it is in. The table's check constraint guarantees the details are there. */
export function toDocumentState(row: DocumentRow): DocumentState {
	if (row.state === 'withdrawn')
		return { state: 'withdrawn', id: row.id, withdrawnAt: row.withdrawnAt! };
	return {
		state: 'published',
		id: row.id,
		title: row.title!,
		description: row.description,
		subjectId: row.subjectId!,
		academicYear: row.academicYear!,
		documentType: row.documentType as DocumentType,
		contributorId: row.contributorId,
		publishedAt: row.publishedAt!
	};
}

export function createDocumentListing(db: Database) {
	return {
		/** Every Document that is Published now, as it is now. */
		async publishedDocuments(): Promise<PublishedDocument[]> {
			const rows = await db.document.findMany({ where: { state: 'published' } });
			return rows.map((row) => toDocumentState(row) as PublishedDocument);
		}
	};
}

export type DocumentListing = ReturnType<typeof createDocumentListing>;
