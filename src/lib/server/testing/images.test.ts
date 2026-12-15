import { expect, it } from 'vitest';
import { MINIO_IMAGE, POSTGRES_IMAGE } from './images';

it('takes the images the tests start from compose.yaml, pinned by digest', () => {
	expect(MINIO_IMAGE).toMatch(/^pgsty\/minio:RELEASE\.[^@]+@sha256:[0-9a-f]{64}$/);
	expect(POSTGRES_IMAGE).toMatch(/^postgres:17-alpine@sha256:[0-9a-f]{64}$/);
});
