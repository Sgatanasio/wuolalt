import { redirect } from '@sveltejs/kit';
import { fieldOf } from '#lib/degree-fields.ts';
import { catalogue, documentPublishing } from '#lib/server/web.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '#lib/document-labels.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.member) redirect(303, '/entrar');
	const documents = await documentPublishing().documentsOf(locals.member.id);
	// The color of each one's Degree. A Published Document's Subject always exists (ADR-0005).
	const subjectIds = [...new Set(documents.map((document) => document.subjectId))];
	const subjects = await Promise.all(subjectIds.map((id) => catalogue().subject(id)));
	const colors = new Map(
		subjects.map((subject, i) => [subjectIds[i], fieldOf(subject?.degreeId ?? '').color])
	);
	return {
		documents: documents.map((document) => ({
			id: document.id,
			title: document.title,
			documentType: DOCUMENT_TYPE_LABELS[document.documentType],
			academicYear: academicYearLabel(document.academicYear),
			color: colors.get(document.subjectId)!
		}))
	};
};
