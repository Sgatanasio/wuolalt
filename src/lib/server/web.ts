// What the web server's routes use: one database client for the process, and the contexts built
// on it. Created on first use, so building the app doesn't need DATABASE_URL.
import { createDatabase, type Database } from './db';
import { createAcademicCatalogue } from './contexts/academic-catalogue';
import { createDiscovery } from './contexts/discovery';
import { createMemberDirectory, createMembership, createPublicNames } from './contexts/membership';
import {
	createAdministration,
	createDocumentListing,
	createDocumentPublishing
} from './contexts/document-publishing';
import { mailFromEnvironment } from './adapters/mail-from-environment';
import { createS3FileStore, s3SettingsFromEnvironment } from './adapters/s3-file-store';
import type { FileStore } from './ports/file-store';
import { createTurnstile, type Turnstile } from './adapters/turnstile';
import type { Mail } from './ports/mail';
import { systemClock } from './ports/clock';

let db: Database | undefined;

export function database(): Database {
	if (!db) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not set');
		db = createDatabase(url);
	}
	return db;
}

export function discovery() {
	return createDiscovery({
		db: database(),
		catalogue: createAcademicCatalogue(database()),
		documents: createDocumentListing(database()),
		members: createPublicNames(database())
	});
}

let mail: Mail | undefined;

function mailer(): Mail {
	mail ??= mailFromEnvironment(systemClock);
	return mail;
}

export function membership() {
	return createMembership({
		db: database(),
		mail: mailer(),
		clock: systemClock,
		files: fileStore()
	});
}

let human: Turnstile | undefined;

/** On when TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set, off otherwise. */
export function turnstile(): Turnstile {
	if (!human) {
		const { TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY, TURNSTILE_VERIFY_URL } = process.env;
		human = createTurnstile(
			TURNSTILE_SITE_KEY && TURNSTILE_SECRET_KEY
				? {
						siteKey: TURNSTILE_SITE_KEY,
						secretKey: TURNSTILE_SECRET_KEY,
						verifyUrl: TURNSTILE_VERIFY_URL || undefined
					}
				: null
		);
	}
	return human;
}

let files: FileStore | undefined;

/** The bucket over the S3 API: Scaleway in production, MinIO in development and tests. */
function fileStore(): FileStore {
	files ??= createS3FileStore(s3SettingsFromEnvironment());
	return files;
}

export function catalogue() {
	return createAcademicCatalogue(database());
}

export function documentPublishing() {
	return createDocumentPublishing({
		db: database(),
		files: fileStore(),
		clock: systemClock,
		catalogue: catalogue()
	});
}

export function administration() {
	return createAdministration({
		db: database(),
		files: fileStore(),
		clock: systemClock,
		catalogue: catalogue(),
		members: createMemberDirectory(database())
	});
}
