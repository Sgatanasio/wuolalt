// What the web server's routes use: one database client for the process, and the contexts built
// on it. Created on first use, so building the app doesn't need DATABASE_URL.
import { createDatabase, type Database } from './db';
import { createAcademicCatalogue } from './contexts/academic-catalogue';
import { createDiscovery } from './contexts/discovery';
import { createMembership, createPublicNames } from './contexts/membership';
import { createDocumentListing, createDocumentPublishing } from './contexts/document-publishing';
import { createBrevoMail } from './adapters/brevo-mail';
import { createS3FileStore } from './adapters/s3-file-store';
import type { FileStore } from './ports/file-store';
import { createOutboxMail } from './adapters/outbox-mail';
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

/**
 * Brevo when BREVO_API_KEY and MAIL_FROM are set; otherwise, for development and end-to-end
 * tests, files in MAIL_OUTBOX_DIR.
 */
function mailer(): Mail {
	if (!mail) {
		const { BREVO_API_KEY, BREVO_API_URL, MAIL_FROM, MAIL_OUTBOX_DIR } = process.env;
		if (BREVO_API_KEY && MAIL_FROM) {
			mail = createBrevoMail({
				apiKey: BREVO_API_KEY,
				sender: { email: MAIL_FROM, name: 'wuolalt' },
				baseUrl: BREVO_API_URL || undefined
			});
		} else if (MAIL_OUTBOX_DIR) {
			mail = createOutboxMail(MAIL_OUTBOX_DIR);
		} else {
			throw new Error('Set BREVO_API_KEY and MAIL_FROM, or MAIL_OUTBOX_DIR for development');
		}
	}
	return mail;
}

export function membership() {
	return createMembership({ db: database(), mail: mailer(), clock: systemClock });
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
	if (!files) {
		const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } =
			process.env;
		if (!S3_ENDPOINT || !S3_REGION || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY)
			throw new Error(
				'Set S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY'
			);
		files = createS3FileStore({
			endpoint: S3_ENDPOINT,
			region: S3_REGION,
			bucket: S3_BUCKET,
			accessKeyId: S3_ACCESS_KEY_ID,
			secretAccessKey: S3_SECRET_ACCESS_KEY
		});
	}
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
