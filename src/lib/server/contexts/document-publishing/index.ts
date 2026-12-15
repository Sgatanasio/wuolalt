// Document Publishing: publishing, correcting and withdrawing Documents.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "document_publishing".
export { createDocumentListing, type DocumentListing } from './listing';
export {
	createDocumentPublishing,
	DESCRIPTION_MAX_LENGTH,
	FIRST_ACADEMIC_YEAR,
	TITLE_MAX_LENGTH,
	DOCUMENT_TYPES,
	type DocumentPublishing,
	type DocumentPublishingDependencies,
	type DocumentState,
	type DocumentType,
	type PublishedDocument,
	type PublishRefusal,
	type PublishRequest,
	type PublishResult,
	type WithdrawnDocument
} from './publishing';
export type { WithdrawalRefusal, WithdrawResult } from './withdrawal';
