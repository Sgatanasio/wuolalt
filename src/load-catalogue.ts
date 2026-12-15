// Loads or corrects the catalogue: `node build/load-catalogue.js <file.json>`, or `-` to read the
// file from standard input (e.g. `kubectl exec -i ... -- node build/load-catalogue.js - < file.json`).
// The file's format is described in src/lib/server/contexts/academic-catalogue/catalogue-file.ts.
// Loading the same file again changes nothing, and nothing is ever removed.
import { readFileSync } from 'node:fs';
import { createDatabase } from './lib/server/db';
import { createAcademicCatalogue } from './lib/server/contexts/academic-catalogue';

const url = process.env.DATABASE_URL;
const path = process.argv[2];
if (!url) throw new Error('DATABASE_URL is not set');
if (!path) {
	console.error('Usage: node build/load-catalogue.js <file.json | ->');
	process.exit(2);
}

const db = createDatabase(url);
try {
	const result = await createAcademicCatalogue(db).load(
		readFileSync(path === '-' ? 0 : path, 'utf8')
	);
	if (result.ok) {
		console.log(`Catalogue loaded: ${result.added} added, ${result.corrected} corrected.`);
	} else {
		console.error('The catalogue file was refused, and nothing was changed:');
		for (const error of result.errors) console.error(`- ${error}`);
		process.exitCode = 1;
	}
} finally {
	await db.$disconnect();
}
