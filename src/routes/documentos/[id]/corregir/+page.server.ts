import { error, fail, redirect } from '@sveltejs/kit';
import { documentPublishing } from '#lib/server/web.ts';
import type {
	Correction,
	CorrectionRefusal
} from '#lib/server/contexts/document-publishing/index.ts';
import { DETAILS_REFUSALS, documentFormOptions, formField } from '#lib/server/document-form.ts';
import type { Actions, PageServerLoad } from './$types';

const FIELDS = ['title', 'description', 'subjectId', 'academicYear', 'documentType'] as const;

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	const document = await documentPublishing().document(params.id);
	// Only the Contributor corrects their Document here; to anyone else it is not there to correct.
	if (document?.state === 'withdrawn') error(410, 'Este documento se ha retirado.');
	if (!document || document.contributorId !== locals.member.id)
		error(404, 'No tienes ningún documento así para corregir.');
	return {
		...(await documentFormOptions()),
		document: {
			id: document.id,
			title: document.title,
			description: document.description ?? '',
			subjectId: document.subjectId,
			academicYear: String(document.academicYear),
			documentType: document.documentType
		}
	};
};

export const actions: Actions = {
	default: async ({ params, request, locals }) => {
		if (!locals.member) redirect(303, '/entrar');
		const form = await request.formData();
		const values = Object.fromEntries(
			FIELDS.map((name) => [name, formField(form, name)])
		) as Record<(typeof FIELDS)[number], string>;

		// Send only what the person changed from what the form showed, so a correction made
		// meanwhile to another detail is kept.
		const changed = FIELDS.filter((name) => values[name] !== formField(form, `shown-${name}`));
		const correction: Correction = {};
		for (const name of changed) {
			if (name === 'academicYear') correction.academicYear = Number(values.academicYear);
			else correction[name] = values[name];
		}

		const result = await documentPublishing().correct(
			params.id,
			{ contributorId: locals.member.id },
			correction
		);
		if (result.ok) redirect(303, `/documentos/${params.id}`);
		if (result.reason === 'not-found') error(404, 'No tienes ningún documento así para corregir.');
		if (result.reason === 'no-member') redirect(303, '/entrar');
		return fail(400, {
			values,
			error: DETAILS_REFUSALS[result.reason satisfies CorrectionRefusal]
		});
	}
};
