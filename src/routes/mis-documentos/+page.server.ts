import { redirect } from '@sveltejs/kit';
import { documentPublishing } from '#lib/server/web.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '#lib/document-labels.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	const documents = await documentPublishing().documentsOf(locals.member.id);
	return {
		documents: documents.map((document) => ({
			id: document.id,
			title: document.title,
			documentType: DOCUMENT_TYPE_LABELS[document.documentType],
			academicYear: academicYearLabel(document.academicYear)
		}))
	};
};
