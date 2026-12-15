import { error } from '@sveltejs/kit';
import { discovery } from '#lib/server/web.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '#lib/document-labels.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const page = await discovery().subject(params.id);
	if (!page) error(404, 'No existe esa asignatura.');
	return {
		...page,
		documents: page.documents.map((document) => ({
			id: document.id,
			title: document.title,
			documentType: DOCUMENT_TYPE_LABELS[document.documentType],
			academicYear: academicYearLabel(document.academicYear),
			contributor: document.contributor
		}))
	};
};
