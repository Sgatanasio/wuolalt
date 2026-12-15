// The Docker images the integration and Playwright tests start, read from compose.yaml so each
// is defined once, pinned by digest, for development, tests and e2e/serve.ts alike.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const compose = readFileSync(path.join(import.meta.dirname, '../../../../compose.yaml'), 'utf8');

function imageOf(service: string): string {
	const match = new RegExp(`^  ${service}:\\n(?:    .*\\n)*?    image: (\\S+)$`, 'm').exec(compose);
	if (!match) throw new Error(`compose.yaml has no image for the service ${service}`);
	return match[1];
}

/** PostgreSQL 17, as in production. */
export const POSTGRES_IMAGE = imageOf('postgres');

/** MinIO no longer publishes images; this is the community fork's build of it. */
export const MINIO_IMAGE = imageOf('minio');
