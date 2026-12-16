// The S3 file store against a MinIO container standing in for the Scaleway bucket.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { startTestBucket, type TestBucket } from '../testing/minio';
import { createS3FileStore } from './s3-file-store';

let bucket: TestBucket;
beforeAll(async () => (bucket = await startTestBucket()), 120_000);
afterAll(async () => await bucket?.stop());

it('stores a PDF unchanged, streams it back, and erases it for good', async () => {
	const files = createS3FileStore(bucket);
	const pdf = new TextEncoder().encode('%PDF-1.7 the same bytes back');

	await files.put('documents/a.pdf', pdf);
	const stream = await files.stream('documents/a.pdf');
	expect(new Uint8Array(await new Response(stream).arrayBuffer())).toEqual(pdf);

	await files.delete('documents/a.pdf');
	expect(await files.stream('documents/a.pdf')).toBeNull();
	await files.delete('documents/a.pdf');
});
