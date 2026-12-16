// Document Publishing: publishing, correcting and withdrawing Documents.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "document_publishing".
export {
	createAdministration,
	WITHDRAWAL_REASON_MAX_LENGTH,
	type Administration,
	type AdministrationDependencies,
	type AdministratorWithdrawalRefusal,
	type ReclassificationRefusal
} from './administration';
export { createDocumentListing, type DocumentListing } from './listing';
export { createNotifications, type NotificationsDependencies } from './notifications';
export {
	createContributorPass,
	type AccountSource,
	type ContributorPass
} from './closed-contributors';
export {
	type Classification,
	type Correction,
	type CorrectionRefusal,
	type CorrectionResult,
	type Corrector
} from './correction';
export {
	DESCRIPTION_MAX_LENGTH,
	DOCUMENT_TYPES,
	FIRST_ACADEMIC_YEAR,
	TITLE_MAX_LENGTH,
	type DocumentType
} from './details';
export {
	createDocumentPublishing,
	type DocumentPublishing,
	type DocumentPublishingDependencies,
	type DocumentState,
	type PublishedDocument,
	type PublishRefusal,
	type PublishRequest,
	type PublishResult,
	type WithdrawnDocument
} from './publishing';
export type { WithdrawalRefusal, WithdrawResult } from './withdrawal';
