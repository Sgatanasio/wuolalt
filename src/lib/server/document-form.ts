// What the forms that publish and correct a Document share: the choices they offer and the
// messages for details that are refused.
import { catalogue } from './web.ts';
import {
	DESCRIPTION_MAX_LENGTH,
	DOCUMENT_TYPES,
	FIRST_ACADEMIC_YEAR,
	TITLE_MAX_LENGTH,
	type CorrectionRefusal
} from './contexts/document-publishing/index.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '../document-labels.ts';
import { systemClock } from './ports/clock.ts';

/** The messages for refused details, whether published or corrected. */
export const DETAILS_REFUSALS: Record<
	Exclude<CorrectionRefusal, 'no-member' | 'not-found'>,
	string
> = {
	'unknown-subject': 'Elige una asignatura de la lista.',
	'title-required': 'Escribe un título.',
	'title-too-long': `El título no puede tener más de ${TITLE_MAX_LENGTH} caracteres.`,
	'description-too-long': `La descripción no puede tener más de ${DESCRIPTION_MAX_LENGTH} caracteres.`,
	'unknown-document-type': 'Elige un tipo de documento de la lista.',
	'invalid-academic-year': 'Elige un curso académico de la lista.'
};

/** The Subjects, Academic Years and Document Types to choose from, and the length limits. */
export async function documentFormOptions() {
	const { universities, degrees, subjects } = await catalogue().snapshot();
	const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es');

	// One group per Degree, so the Subject is picked by University, then Degree, then Subject.
	const subjectGroups = universities.sort(byName).flatMap((university) =>
		degrees
			.filter((degree) => degree.universityId === university.id)
			.sort(byName)
			.map((degree) => ({
				degreeId: degree.id,
				label: `${university.name} · ${degree.name}`,
				subjects: subjects
					.filter((subject) => subject.degreeId === degree.id)
					.sort(byName)
					.map(({ id, name }) => ({ id, name }))
			}))
	);
	const academicYears = [];
	for (let year = systemClock.now().getUTCFullYear(); year >= FIRST_ACADEMIC_YEAR; year--)
		academicYears.push({ value: year, label: academicYearLabel(year) });

	return {
		subjectGroups,
		academicYears,
		documentTypes: DOCUMENT_TYPES.map((value) => ({ value, label: DOCUMENT_TYPE_LABELS[value] })),
		titleMaxLength: TITLE_MAX_LENGTH,
		descriptionMaxLength: DESCRIPTION_MAX_LENGTH
	};
}

export function formField(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}
