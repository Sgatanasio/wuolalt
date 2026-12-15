// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Member } from '#lib/server/contexts/membership/index.ts';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** The signed-in Member, or `null` (set by src/hooks.server.ts). */
			member: Member | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
