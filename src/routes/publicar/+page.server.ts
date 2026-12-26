import { fail, redirect } from '@sveltejs/kit';
import { documentPublishing } from '#lib/server/web.ts';
import type { PublishRefusal } from '#lib/server/contexts/document-publishing/index.ts';
import { DETAILS_REFUSALS, documentFormOptions, formField } from '#lib/server/document-form.ts';
import type { Actions, PageServerLoad } from './$types';

const REFUSALS: Record<PublishRefusal, string> = {
	...DETAILS_REFUSALS,
	'no-member': 'Tienes que entrar para publicar.',
	'no-sharing-declaration':
		'Tienes que declarar que tienes derecho a compartir este contenido para publicarlo.',
	'not-a-pdf': 'El archivo no es un PDF válido.',
	'too-large': 'El archivo pesa más de 50 MB.',
	encrypted:
		'El PDF está cifrado o protegido con contraseña. Guarda una copia sin protección y súbela.'
};

const EMPTY_VALUES = {
	title: '',
	description: '',
	subjectId: '',
	academicYear: '',
	documentType: ''
};

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.member) redirect(303, '/entrar');
	const options = await documentFormOptions();
	// A Subject's page links here with its Subject already chosen.
	const wanted = url.searchParams.get('asignatura');
	const exists = options.subjectGroups.some((group) =>
		group.subjects.some((subject) => subject.id === wanted)
	);
	return { ...options, subjectId: wanted && exists ? wanted : '' };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await readForm(request);
		// The server stops reading a body over BODY_SIZE_LIMIT (60M), before the file can be checked.
		if (!form) return fail(413, { values: EMPTY_VALUES, error: REFUSALS['too-large'] });
		const file = form.get('pdf');
		const values = {
			title: formField(form, 'title'),
			description: formField(form, 'description'),
			subjectId: formField(form, 'subjectId'),
			academicYear: formField(form, 'academicYear'),
			documentType: formField(form, 'documentType')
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

/** The submitted form, or `null` when the body is over the server's BODY_SIZE_LIMIT. */
async function readForm(request: Request): Promise<FormData | null> {
	try {
		return await request.formData();
	} catch (error) {
		// SvelteKit fails the body with an error whose status is 413.
		if (error instanceof Error && 'status' in error && error.status === 413) return null;
		throw error;
	}
}
