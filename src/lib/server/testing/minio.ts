// Starts a real MinIO in Docker (Testcontainers) with an empty bucket, to stand in for the
// Scaleway bucket over the S3 API. MinIO no longer publishes images, so this is the community
// fork's build of it. Never point a test at a real cloud service.
import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { MinioContainer } from '@testcontainers/minio';

export interface TestBucket {
	endpoint: string;
	region: string;
	bucket: string;
	accessKeyId: string;
	secretAccessKey: string;
	stop(): Promise<void>;
}

export async function startTestBucket(bucket = 'wuolalt-test'): Promise<TestBucket> {
	const container = await new MinioContainer('pgsty/minio:RELEASE.2026-08-04T00-00-00Z').start();
	const settings = {
		endpoint: container.getConnectionUrl(),
		region: 'us-east-1',
		bucket,
		accessKeyId: container.getUsername(),
		secretAccessKey: container.getPassword()
	};
	const client = new S3Client({
		endpoint: settings.endpoint,
		region: settings.region,
		forcePathStyle: true,
		credentials: settings
	});
	await client.send(new CreateBucketCommand({ Bucket: bucket }));
	client.destroy();
	return { ...settings, stop: async () => void (await container.stop()) };
}
