// What the web server's routes use: one database client for the process, and the contexts built
// on it. Created on first use, so building the app doesn't need DATABASE_URL.
import { createDatabase, type Database } from './db';
import { createAcademicCatalogue } from './contexts/academic-catalogue';
import { createDiscovery } from './contexts/discovery';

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
	return createDiscovery({ db: database(), catalogue: createAcademicCatalogue(database()) });
}
