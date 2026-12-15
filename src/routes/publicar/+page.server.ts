import { fail, redirect } from '@sveltejs/kit';
import { catalogue, documentPublishing } from '#lib/server/web.ts';
import {
	DESCRIPTION_MAX_LENGTH,
	DOCUMENT_TYPES,
	FIRST_ACADEMIC_YEAR,
	TITLE_MAX_LENGTH,
	type PublishRefusal
} from '#lib/server/contexts/document-publishing/index.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '#lib/document-labels.ts';
import { systemClock } from '#lib/server/ports/clock.ts';
import type { Actions, PageServerLoad } from './$types';

const REFUSALS: Record<PublishRefusal, string> = {
	'no-member': 'Tienes que entrar para publicar.',
	'no-sharing-declaration':
		'Tienes que declarar que tienes derecho a compartir este contenido para publicarlo.',
	'unknown-subject': 'Elige una asignatura de la lista.',
	'title-required': 'Escribe un título.',
	'title-too-long': `El título no puede tener más de ${TITLE_MAX_LENGTH} caracteres.`,
	'description-too-long': `La descripción no puede tener más de ${DESCRIPTION_MAX_LENGTH} caracteres.`,
	'unknown-document-type': 'Elige un tipo de documento de la lista.',
	'invalid-academic-year': 'Elige un curso académico de la lista.',
	'not-a-pdf': 'El archivo no es un PDF válido.',
	'too-large': 'El archivo pesa más de 50 MB.',
	encrypted:
		'El PDF está cifrado o protegido con contraseña. Guarda una copia sin protección y súbela.'
};

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	const { universities, degrees, subjects } = await catalogue().snapshot();
	const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es');

	// One group per Degree, so the Subject is picked by University, then Degree, then Subject.
	const subjectGroups = universities.sort(byName).flatMap((university) =>
		degrees
			.filter((degree) => degree.universityId === university.id)
			.sort(byName)
			.map((degree) => ({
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
};

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const file = form.get('pdf');
		const values = {
			title: field(form, 'title'),
			description: field(form, 'description'),
			subjectId: field(form, 'subjectId'),
			academicYear: field(form, 'academicYear'),
			documentType: field(form, 'documentType')
		};

		const result = await documentPublishing().publish({
			contributorId: locals.member?.id ?? null,
			sharingDeclared: form.get('sharingDeclared') === 'on',
			pdf: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(),
			...values,
			academicYear: Number(values.academicYear)
		});
		if (result.ok) redirect(303, `/documentos/${result.documentId}`);
		return fail(result.reason === 'too-large' ? 413 : 400, {
			values,
			error: REFUSALS[result.reason]
		});
	}
};
