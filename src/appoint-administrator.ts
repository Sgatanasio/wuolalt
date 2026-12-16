// Appoints an Administrator by hand: `node build/appoint-administrator.js <email>`, with
// DATABASE_URL set (e.g. `kubectl exec ... -- node build/appoint-administrator.js ana@uco.es`).
// The person must already have opened an account with that address.
import { createDatabase } from './lib/server/db';
import { createMemberDirectory } from './lib/server/contexts/membership';

const url = process.env.DATABASE_URL;
const email = process.argv[2];
if (!url) throw new Error('DATABASE_URL is not set');
if (!email) {
	console.error('Usage: node build/appoint-administrator.js <email>');
	process.exit(2);
}

const db = createDatabase(url);
try {
	if (await createMemberDirectory(db).appointAdministrator(email)) {
		console.log('Appointed: the Member with that address is now an Administrator.');
	} else {
		console.error('No open account has that address; nothing was changed.');
		process.exitCode = 1;
	}
} finally {
	await db.$disconnect();
}
