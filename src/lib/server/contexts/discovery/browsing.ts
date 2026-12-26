// What readers browse: University → Degree → Subjects, grouped by Year of Study.
import type { Database } from '../../db';

export interface UniversityView {
	id: string;
	name: string;
}

export interface DegreeView {
	id: string;
	code: string;
	name: string;
}

export interface DegreeInList extends DegreeView {
	/** How many Subjects it has. */
	subjects: number;
}

export interface SubjectInList {
	id: string;
	code: string;
	name: string;
}

export interface SubjectView extends SubjectInList {
	yearOfStudy: number | null;
}

/** Subjects of one Year of Study, or of none (`yearOfStudy: null`), which always comes last. */
export interface YearGroup {
	yearOfStudy: number | null;
	subjects: SubjectInList[];
}

export interface UniversityPage {
	university: UniversityView;
	degrees: DegreeInList[];
}

export interface DegreePage {
	university: UniversityView;
	degree: DegreeView;
	years: YearGroup[];
}

export interface SubjectPage {
	university: UniversityView;
	degree: DegreeView;
	subject: SubjectView;
	/** Newest Academic Year first, then most recently Published first. */
	documents: DocumentInList[];
}

export interface DocumentInList {
	id: string;
	title: string;
	documentType: string;
	/** The year the Academic Year starts in: 2025 is 2025–26. */
	academicYear: number;
	/** The Contributor's Public Name, or `null` when the Document has no Contributor. */
	contributor: string | null;
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const byName = (a: { name: string }, b: { name: string }) => collator.compare(a.name, b.name);

const university = { select: { id: true, name: true } } as const;
const degree = { select: { id: true, code: true, name: true } } as const;

export function createBrowsing(db: Database) {
	return {
		async universities(): Promise<UniversityView[]> {
			return (await db.discoveryUniversity.findMany(university)).sort(byName);
		},

		async university(id: string): Promise<UniversityPage | null> {
			const found = await db.discoveryUniversity.findUnique({ where: { id }, ...university });
			if (!found) return null;
			const degrees = await db.discoveryDegree.findMany({ where: { universityId: id }, ...degree });
			const counts = await db.discoverySubject.groupBy({
				by: ['degreeId'],
				where: { degreeId: { in: degrees.map((d) => d.id) } },
				_count: true
			});
			const subjects = new Map(counts.map((row) => [row.degreeId, row._count]));
			return {
				university: found,
				degrees: degrees.map((d) => ({ ...d, subjects: subjects.get(d.id) ?? 0 })).sort(byName)
			};
		},

		async degree(id: string): Promise<DegreePage | null> {
			const found = await db.discoveryDegree.findUnique({ where: { id } });
			const parent =
				found &&
				(await db.discoveryUniversity.findUnique({
					where: { id: found.universityId },
					...university
				}));
			if (!found || !parent) return null;
			const subjects = await db.discoverySubject.findMany({ where: { degreeId: id } });
			return {
				university: parent,
				degree: { id: found.id, code: found.code, name: found.name },
				years: groupByYearOfStudy(subjects)
			};
		},

		async subject(id: string): Promise<SubjectPage | null> {
			const found = await db.discoverySubject.findUnique({ where: { id } });
			const parentDegree =
				found && (await db.discoveryDegree.findUnique({ where: { id: found.degreeId } }));
			const parentUniversity =
				parentDegree &&
				(await db.discoveryUniversity.findUnique({
					where: { id: parentDegree.universityId },
					...university
				}));
			if (!found || !parentDegree || !parentUniversity) return null;
			const documents = await db.discoveryDocument.findMany({
				where: { subjectId: id },
				orderBy: [{ academicYear: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }],
				select: { id: true, title: true, documentType: true, academicYear: true, contributor: true }
			});
			return {
				university: parentUniversity,
				degree: { id: parentDegree.id, code: parentDegree.code, name: parentDegree.name },
				subject: {
					id: found.id,
					code: found.code,
					name: found.name,
					yearOfStudy: found.yearOfStudy
				},
				documents
			};
		}
	};
}

function groupByYearOfStudy(subjects: SubjectView[]): YearGroup[] {
	const groups = new Map<number | null, SubjectInList[]>();
	for (const { yearOfStudy, id, code, name } of subjects) {
		groups.set(yearOfStudy, [...(groups.get(yearOfStudy) ?? []), { id, code, name }]);
	}
	return [...groups.entries()]
		.sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
		.map(([yearOfStudy, list]) => ({ yearOfStudy, subjects: list.sort(byName) }));
}
