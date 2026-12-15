// The Prisma client. Each context reads and writes only the tables in its own schema.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './db/generated/client';

export type Database = PrismaClient;

export function createDatabase(url: string): Database {
	return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}
