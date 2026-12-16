// In-memory fakes of the four ports, for tests. Each keeps what it was given so tests can look.
import type { Alerts } from '../ports/alerts';
import type { Clock } from '../ports/clock';
import type { FileStore } from '../ports/file-store';
import type { Mail, MailMessage } from '../ports/mail';

/** A clock that stands still until a test moves it. */
export class FakeClock implements Clock {
	#now: Date;

	constructor(start: Date | string = '2026-01-01T00:00:00Z') {
		this.#now = new Date(start);
	}

	now(): Date {
		return new Date(this.#now);
	}

	advance(milliseconds: number): void {
		this.#now = new Date(this.#now.getTime() + milliseconds);
	}
}

export class FakeAlerts implements Alerts {
	readonly raised: string[] = [];

	raise(code: string): Promise<void> {
		this.raised.push(code);
		return Promise.resolve();
	}
}

export class FakeMail implements Mail {
	readonly sent: MailMessage[] = [];
	/** The addresses whose logs the email service was asked to erase, in order. */
	readonly erasedLogs: string[] = [];
	/** While `true`, sending and erasing fail as if the email service were down. */
	failing = false;

	eraseLogsFor(address: string): Promise<void> {
		if (this.failing) return Promise.reject(new Error('the email service is down'));
		this.erasedLogs.push(address);
		return Promise.resolve();
	}

	send(message: MailMessage): Promise<void> {
		if (this.failing) return Promise.reject(new Error('the email service is down'));
		this.sent.push({ ...message });
		return Promise.resolve();
	}
}

export class FakeFileStore implements FileStore {
	readonly files = new Map<string, Uint8Array>();
	/** While `true`, every call fails as if the bucket were unreachable. */
	failing = false;

	#unreachable(): Promise<never> {
		return Promise.reject(new Error('the file store is unreachable'));
	}

	put(key: string, bytes: Uint8Array): Promise<void> {
		if (this.failing) return this.#unreachable();
		this.files.set(key, bytes.slice());
		return Promise.resolve();
	}

	stream(key: string): Promise<ReadableStream<Uint8Array> | null> {
		if (this.failing) return this.#unreachable();
		const bytes = this.files.get(key);
		if (!bytes) return Promise.resolve(null);
		const copy = bytes.slice();
		return Promise.resolve(
			new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(copy);
					controller.close();
				}
			})
		);
	}

	delete(key: string): Promise<void> {
		if (this.failing) return this.#unreachable();
		this.files.delete(key);
		return Promise.resolve();
	}
}
