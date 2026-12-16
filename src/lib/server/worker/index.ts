// The worker's pass: what runs about every minute (ADR-0008). Later tickets add each context's
// re-read loop, pending messages and the late-erasure check here. Each step runs even when an
// earlier one fails.
import type { Database } from '../db';
import type { Alerts } from '../ports/alerts';
import type { Clock } from '../ports/clock';
import type { FileStore } from '../ports/file-store';
import type { Mail } from '../ports/mail';
import { createAcademicCatalogue } from '../contexts/academic-catalogue';
import { createDiscovery } from '../contexts/discovery';
import {
	createContributorPass,
	createDocumentListing,
	createDocumentPublishing,
	createNotifications
} from '../contexts/document-publishing';
import {
	createMemberDirectory,
	createMembership,
	createOpenAccounts,
	createPublicNames
} from '../contexts/membership';

export interface WorkerDependencies {
	db: Database;
	files: FileStore;
	clock: Clock;
	alerts: Alerts;
	mail: Mail;
}

export type PassResult = { ok: true; finishedAt: Date } | { ok: false };

export function createWorker({ db, files, clock, alerts, mail }: WorkerDependencies) {
	const catalogue = createAcademicCatalogue(db);
	const publishing = createDocumentPublishing({ db, files, clock, catalogue });
	const membership = createMembership({ db, mail, clock, files });
	const contributors = createContributorPass({ db, accounts: createOpenAccounts(db) });
	const discovery = createDiscovery({
		db,
		catalogue,
		documents: createDocumentListing(db),
		members: createPublicNames(db)
	});
	const notifications = createNotifications({
		db,
		mail,
		clock,
		members: createMemberDirectory(db)
	});
	return {
		/** Runs one pass. A failure is reported to the operator by a code, never by its details. */
		async runPass(): Promise<PassResult> {
			const steps = [
				// Before Discovery, so the same pass erases a closed account's link to its Documents.
				() => contributors.runPass(),
				() => discovery.runPass(),
				// Withdrawals whose PDF couldn't be erased at once, or not added to the erasure file.
				() => publishing.finishErasures(),
				// Messages to Contributors about an Administrator's action.
				() => notifications.runPass(),
				// Closed accounts whose logs or erasure-file entry couldn't be done at once.
				() => membership.finishClosures()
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
