// The worker's pass: what runs about every minute (ADR-0008). Later tickets add each context's
// re-read loop, pending messages and the late-erasure check here.
import type { Database } from '../db';
import type { Alerts } from '../ports/alerts';
import type { Clock } from '../ports/clock';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import { createDocumentListing } from '../contexts/document-publishing';
import { createPublicNames } from '../contexts/membership';

export interface WorkerDependencies {
	db: Database;
	clock: Clock;
	alerts: Alerts;
}

export type PassResult = { ok: true; finishedAt: Date } | { ok: false };

export function createWorker({ db, clock, alerts }: WorkerDependencies) {
	const discovery = createDiscovery({
		db,
		catalogue: createAcademicCatalogue(db),
		documents: createDocumentListing(db),
		members: createPublicNames(db)
	});
	return {
		/** Runs one pass. A failure is reported to the operator by a code, never by its details. */
		async runPass(): Promise<PassResult> {
			try {
				await discovery.runPass();
				return { ok: true, finishedAt: clock.now() };
			} catch {
				await alerts.raise('worker-pass-failed');
				return { ok: false };
			}
		}
	};
}
