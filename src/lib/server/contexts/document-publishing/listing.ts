// Reading Published Documents, for the other contexts' re-read passes (ADR-0008).
import type { Database } from '../../db';
import type { DocumentType } from './details';
import type { PublishedDocument } from './publishing';

type DocumentRow = Awaited<ReturnType<Database['document']['findFirstOrThrow']>>;

export function toPublishedDocument(row: DocumentRow): PublishedDocument {
	return {
		id: row.id,
		title: row.title,
		description: row.description,
		subjectId: row.subjectId,
		academicYear: row.academicYear,
		documentType: row.documentType as DocumentType,
		contributorId: row.contributorId,
		publishedAt: row.publishedAt
	};
}

export function createDocumentListing(db: Database) {
	return {
		/** Every Document that is Published now, as it is now. */
		async publishedDocuments(): Promise<PublishedDocument[]> {
			return (await db.document.findMany()).map(toPublishedDocument);
		},

		/** The Documents this Contributor has Published, newest first. */
		async documentsOf(contributorId: string): Promise<PublishedDocument[]> {
			const rows = await db.document.findMany({
				where: { contributorId },
				orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }]
			});
			return rows.map(toPublishedDocument);
		}
	};
}

export type DocumentListing = ReturnType<typeof createDocumentListing>;
