// The file store over the S3 API: the Scaleway bucket in production, MinIO in tests and
// development. The bucket has versioning off, so deleting an object erases it for good.
import {
	DeleteObjectCommand,
	GetObjectCommand,
	NoSuchKey,
	PutObjectCommand,
	S3Client
} from '@aws-sdk/client-s3';
import type { FileStore } from '../ports/file-store';

export interface S3Settings {
	/** For example `https://s3.fr-par.scw.cloud`. */
	endpoint: string;
	region: string;
	bucket: string;
	accessKeyId: string;
	secretAccessKey: string;
}

export function createS3FileStore(settings: S3Settings): FileStore {
	const client = new S3Client({
		endpoint: settings.endpoint,
		region: settings.region,
		forcePathStyle: true,
		credentials: {
			accessKeyId: settings.accessKeyId,
			secretAccessKey: settings.secretAccessKey
		}
	});
	const Bucket = settings.bucket;

	return {
		async put(key, bytes) {
			await client.send(
				new PutObjectCommand({ Bucket, Key: key, Body: bytes, ContentType: 'application/pdf' })
			);
		},

		async stream(key) {
			try {
				const object = await client.send(new GetObjectCommand({ Bucket, Key: key }));
				return object.Body?.transformToWebStream() ?? null;
			} catch (error) {
				if (error instanceof NoSuchKey) return null;
				throw error;
			}
		},

		async delete(key) {
			await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
		}
	};
}
