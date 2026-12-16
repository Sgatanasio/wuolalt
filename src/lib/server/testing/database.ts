// Starts a real PostgreSQL 17 in Docker (Testcontainers) with every migration applied.
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync } from 'node:child_process';
import { createDatabase, type Database } from '../db';
import { POSTGRES_IMAGE } from './images';

export interface TestDatabase {
	db: Database;
	url: string;
	container: StartedPostgreSqlContainer;
	stop(): Promise<void>;
}

export async function startTestDatabase(): Promise<TestDatabase> {
	const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
	const url = container.getConnectionUri();
	execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
		env: { ...process.env, DATABASE_URL: url },
		stdio: 'pipe'
	});
	const db = createDatabase(url);
	return {
		db,
		url,
		container,
		async stop() {
			await db.$disconnect();
			await container.stop();
		}
	};
}
