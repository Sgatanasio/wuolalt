// Revokes an Administrator by hand: `node build/revoke-administrator.js <email>`, with
// DATABASE_URL set (e.g. `kubectl exec ... -- node build/revoke-administrator.js ana@uco.es`).
// The Member keeps their account and Documents; they are only no longer an Administrator.
import { createDatabase } from './lib/server/db';
import { createMemberDirectory } from './lib/server/contexts/membership';

const url = process.env.DATABASE_URL;
const email = process.argv[2];
if (!url) throw new Error('DATABASE_URL is not set');
if (!email) {
	console.error('Usage: node build/revoke-administrator.js <email>');
	process.exit(2);
}

const db = createDatabase(url);
try {
	if (await createMemberDirectory(db).revokeAdministrator(email)) {
		console.log('Revoked: the Member with that address is no longer an Administrator.');
	} else {
		console.error('No open account has that address; nothing was changed.');
		process.exitCode = 1;
	}
} finally {
	await db.$disconnect();
}
