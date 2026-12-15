// An Administrator withdraws any Document with a reason, or corrects how it is classified.
// Its Contributor is sent a message by the worker.
import { error, fail, redirect } from '@sveltejs/kit';
import { administration, documentPublishing } from '#lib/server/web.ts';
import {
	WITHDRAWAL_REASON_MAX_LENGTH,
	type AdministratorWithdrawalRefusal,
	type Classification,
	type ReclassificationRefusal
} from '#lib/server/contexts/document-publishing/index.ts';
import { DETAILS_REFUSALS, documentFormOptions, formField } from '#lib/server/document-form.ts';
import type { Actions, PageServerLoad } from './$types';

const NOT_ADMINISTRATOR = 'Solo un administrador puede hacer esto.';

const WITHDRAWAL_REFUSALS: Record<AdministratorWithdrawalRefusal, string> = {
	'not-administrator': NOT_ADMINISTRATOR,
	'reason-required': 'Escribe el motivo de la retirada.',
	'reason-too-long': `El motivo no puede tener más de ${WITHDRAWAL_REASON_MAX_LENGTH} caracteres.`,
	'not-found': 'No existe ese documento.',
	'not-contributor': NOT_ADMINISTRATOR,
	'already-withdrawn': 'Este documento ya se ha retirado.'
};

const CLASSIFICATION_FIELDS = ['subjectId', 'academicYear', 'documentType'] as const;

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	if (!locals.member.isAdministrator) error(403, NOT_ADMINISTRATOR);
	const document = await documentPublishing().document(params.id);
	if (!document) error(404, 'No existe ese documento.');
	if (document.state === 'withdrawn')
		return {
			withdrawn: {
				id: document.id,
				reason: await administration().withdrawalReason(locals.member.id, document.id)
			}
		};
	return {
		...(await documentFormOptions()),
		document: {
			id: document.id,
			title: document.title,
			subjectId: document.subjectId,
			academicYear: String(document.academicYear),
			documentType: document.documentType
		}
	};
};

export const actions: Actions = {
	withdraw: async ({ params, request, locals }) => {
		if (!locals.member) redirect(303, '/entrar');
		const form = await request.formData();
		const result = await administration().withdraw({
			administratorId: locals.member.id,
			documentId: params.id,
			reason: formField(form, 'reason')
		});
		if (result.ok) redirect(303, `/documentos/${params.id}/administrar`);
		return fail(result.reason === 'not-administrator' ? 403 : 400, {
			error: WITHDRAWAL_REFUSALS[result.reason],
			reason: formField(form, 'reason')
		});
	},

	correct: async ({ params, request, locals }) => {
		if (!locals.member) redirect(303, '/entrar');
		const form = await request.formData();
		// Send only what the Administrator changed from what the form showed.
		const classification: Classification = {};
		for (const name of CLASSIFICATION_FIELDS) {
			const value = formField(form, name);
			if (value === formField(form, `shown-${name}`)) continue;
			if (name === 'academicYear') classification.academicYear = Number(value);
			else classification[name] = value;
		}
		const result = await administration().correct({
			administratorId: locals.member.id,
			documentId: params.id,
			classification
		});
		if (result.ok) redirect(303, `/documentos/${params.id}`);
		const reason: ReclassificationRefusal = result.reason;
		if (reason === 'not-administrator') return fail(403, { error: NOT_ADMINISTRATOR });
		if (reason === 'not-found') error(404, 'No existe ese documento.');
		return fail(400, { error: DETAILS_REFUSALS[reason] });
	}
};
