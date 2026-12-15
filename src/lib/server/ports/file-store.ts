/** Keeps files unchanged, hands them out and erases them for good (a Scaleway bucket in production). */
export interface FileStore {
	put(key: string, bytes: Uint8Array): Promise<void>;
	/** The file's bytes as a stream, or `null` when there is no file under `key`. */
	stream(key: string): Promise<ReadableStream<Uint8Array> | null>;
	/** Erases the file. Erasing a file that isn't there is not an error. */
	delete(key: string): Promise<void>;
}
