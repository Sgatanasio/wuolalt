// Academic Catalogue: Universities, Degrees and Subjects.
// This file is the context's only public entry point: other code imports from here, never from
// the files beside it (eslint-plugin-boundaries enforces this). Its tables live in its own
// PostgreSQL schema, "academic_catalogue".
export { parseCatalogueFile } from './catalogue-file';
export type {
	CatalogueFile,
	DegreeEntry,
	ParseResult,
	SubjectEntry,
	UniversityEntry
} from './catalogue-file';
export { createAcademicCatalogue } from './catalogue';
export type {
	AcademicCatalogue,
	CatalogueSnapshot,
	Degree,
	LoadResult,
	Subject,
	University
} from './catalogue';
