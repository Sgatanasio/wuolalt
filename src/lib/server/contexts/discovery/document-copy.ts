// Discovery's copy of the Published Documents and their Contributors' Public Names, and the part of
// the re-read pass that keeps it in line with Document Publishing and Membership (ADR-0008).
import type { Database } from '../../db';
import type { PublishedDocument } from '../document-publishing';

export interface DocumentSource {
	/** Every Document that is Published now. */
	publishedDocuments(): Promise<PublishedDocument[]>;
}

export interface PublicNameSource {
	/** The Public Names of those of these Members whose account is open now. */
	publicNamesOf(memberIds: readonly string[]): Promise<Map<string, string>>;
}

type CopiedDocument = {
	id: string;
	subjectId: string;
	title: string;
	documentType: string;
	academicYear: number;
	publishedAt: Date;
	contributor: string | null;
};

/**
 * Adds what is newly Published, corrects what changed, and erases every Document that is no longer
 * Published and every Public Name whose account has closed. Reads only the present state, so
 * withdrawn and closed always win.
 */
export async function syncDocuments(
	db: Database,
	documents: DocumentSource,
	members: PublicNameSource
): Promise<void> {
	const published = await documents.publishedDocuments();
	const names = await members.publicNamesOf(
		published.flatMap((document) => (document.contributorId ? [document.contributorId] : []))
	);
	const wanted: CopiedDocument[] = published.map((document) => ({
		id: document.id,
		subjectId: document.subjectId,
		title: document.title,
		documentType: document.documentType,
		academicYear: document.academicYear,
		publishedAt: document.publishedAt,
		contributor: (document.contributorId && names.get(document.contributorId)) ?? null
	}));

	await db.$transaction(async (tx) => {
		const copy = await tx.discoveryDocument.findMany();
		const copied = new Map(copy.map((row) => [row.id, row]));
		for (const row of wanted) {
			const before = copied.get(row.id);
			if (before && same(before, row)) continue;
			await tx.discoveryDocument.upsert({ where: { id: row.id }, create: row, update: row });
		}
		const wantedIds = new Set(wanted.map((row) => row.id));
		await tx.discoveryDocument.deleteMany({
			where: { id: { in: copy.filter((row) => !wantedIds.has(row.id)).map((row) => row.id) } }
		});
	});
}

function same(a: CopiedDocument, b: CopiedDocument): boolean {
	return (
		a.subjectId === b.subjectId &&
		a.title === b.title &&
		a.documentType === b.documentType &&
		a.academicYear === b.academicYear &&
		a.publishedAt.getTime() === b.publishedAt.getTime() &&
		a.contributor === b.contributor
	);
}
