import { error, fail, redirect } from '@sveltejs/kit';
import { documentPublishing } from '#lib/server/web.ts';
import type { WithdrawalRefusal } from '#lib/server/contexts/document-publishing/index.ts';
import type { Actions, PageServerLoad } from './$types';

const REFUSALS: Record<WithdrawalRefusal, string> = {
	'not-found': 'No existe ese documento.',
	'not-contributor': 'Solo quien compartió el documento puede retirarlo.',
	'already-withdrawn': 'Este documento ya se ha retirado.'
};

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	const document = await documentPublishing().document(params.id);
	if (!document) error(404, 'No existe ese documento.');
	if (document.state === 'withdrawn') error(410, 'Este documento se ha retirado.');
	if (document.contributorId !== locals.member.id) error(403, REFUSALS['not-contributor']);
	return { document: { id: document.id, title: document.title } };
};

export const actions: Actions = {
	default: async ({ params, locals }) => {
		if (!locals.member) redirect(303, '/entrar');
		const result = await documentPublishing().withdraw({
			documentId: params.id,
			contributorId: locals.member.id
		});
		if (result.ok) redirect(303, `/documentos/${params.id}`);
		return fail(result.reason === 'not-found' ? 404 : 409, { error: REFUSALS[result.reason] });
	}
};
