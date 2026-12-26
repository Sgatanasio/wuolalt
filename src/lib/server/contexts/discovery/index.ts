// Discovery: searching, browsing and Related Documents. Read-only: everything it holds is rebuilt from the other contexts.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "discovery".
import type { Database } from '../../db';
import { createBrowsing } from './browsing';
import { createFinding } from './finding';
import { syncCatalogue, type CatalogueSource } from './catalogue-copy';
import { syncDocuments, type DocumentSource, type PublicNameSource } from './document-copy';

export interface DiscoveryDependencies {
	db: Database;
	/** The Academic Catalogue, read by the re-read pass. */
	catalogue: CatalogueSource;
	/** Document Publishing, read by the re-read pass. */
	documents: DocumentSource;
	/** Membership's Public Names, read by the re-read pass. */
	members: PublicNameSource;
}

export function createDiscovery({ db, catalogue, documents, members }: DiscoveryDependencies) {
	return {
		...createBrowsing(db),
		...createFinding(db),

		/**
		 * One re-read pass (ADR-0008): brings Discovery's copy in line with what the other contexts
		 * hold now, and erases what is no longer there. Idempotent.
		 */
		async runPass(): Promise<void> {
			await syncCatalogue(db, catalogue);
			await syncDocuments(db, documents, members);
		}
	};
}

export type Discovery = ReturnType<typeof createDiscovery>;
export type { CatalogueMatch } from './finding';
export type {
	DegreeInList,
	DegreePage,
	DegreeView,
	DocumentInList,
	SubjectInList,
	SubjectPage,
	SubjectView,
	UniversityPage,
	UniversityView,
	YearGroup
} from './browsing';
