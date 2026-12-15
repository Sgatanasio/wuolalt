// Discovery: searching, browsing and Related Documents. Read-only: everything it holds is rebuilt from the other contexts.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "discovery".
import type { Database } from '../../db';
import { createBrowsing } from './browsing';
import { syncCatalogue, type CatalogueSource } from './catalogue-copy';

export interface DiscoveryDependencies {
	db: Database;
	/** The Academic Catalogue, read by the re-read pass. */
	catalogue: CatalogueSource;
}

export function createDiscovery({ db, catalogue }: DiscoveryDependencies) {
	return {
		...createBrowsing(db),

		/**
		 * One re-read pass (ADR-0008): brings Discovery's copy in line with what the other contexts
		 * hold now, and erases what is no longer there. Idempotent.
		 */
		async runPass(): Promise<void> {
			await syncCatalogue(db, catalogue);
		}
	};
}

export type Discovery = ReturnType<typeof createDiscovery>;
export type {
	DegreePage,
	DegreeView,
	SubjectInList,
	SubjectPage,
	SubjectView,
	UniversityPage,
	UniversityView,
	YearGroup
} from './browsing';
