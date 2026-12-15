// The worker's pass: what runs about every minute (ADR-0008). Later tickets add each context's
// re-read loop, pending messages and the late-erasure check here. Each step runs even when an
// earlier one fails.
import type { Database } from '../db';
import type { Alerts } from '../ports/alerts';
import type { Clock } from '../ports/clock';
import type { FileStore } from '../ports/file-store';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import { createDocumentListing, createDocumentPublishing } from '../contexts/document-publishing';
import { createPublicNames } from '../contexts/membership';

export interface WorkerDependencies {
	db: Database;
	files: FileStore;
	clock: Clock;
	alerts: Alerts;
}

export type PassResult = { ok: true; finishedAt: Date } | { ok: false };

export function createWorker({ db, files, clock, alerts }: WorkerDependencies) {
	const catalogue = createAcademicCatalogue(db);
	const publishing = createDocumentPublishing({ db, files, clock, catalogue });
	const discovery = createDiscovery({
		db,
		catalogue,
		documents: createDocumentListing(db),
		members: createPublicNames(db)
	});
	return {
		/** Runs one pass. A failure is reported to the operator by a code, never by its details. */
		async runPass(): Promise<PassResult> {
			const steps = [
				() => discovery.runPass(),
				// Withdrawals whose PDF couldn't be erased at once, or not added to the erasure file.
				() => publishing.finishErasures()
			];
			let ok = true;
			for (const step of steps) {
				try {
					await step();
				} catch {
					ok = false;
				}
			}
			if (ok) return { ok: true, finishedAt: clock.now() };
			await alerts.raise('worker-pass-failed');
			return { ok: false };
		}
	};
}
