import { error } from '@sveltejs/kit';
import { catalogue, documentPublishing, membership } from '#lib/server/web.ts';
import { academicYearLabel, DOCUMENT_TYPE_LABELS } from '#lib/document-labels.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const document = await documentPublishing().document(params.id);
	if (!document) error(404, 'No existe ese documento.');
	// A Withdrawn Document's link says only that it was withdrawn (ADR-0001).
	if (document.state === 'withdrawn') error(410, 'Este documento se ha retirado.');

	const subject = await catalogue().subject(document.subjectId);
	// A Published Document's Subject always exists (ADR-0005).
	if (!subject) throw new Error('a Published Document has no Subject');
	const degree = await catalogue().degree(subject.degreeId);
	const university = degree && (await catalogue().university(degree.universityId));
	const contributor = document.contributorId
		? await membership().publicNameOf(document.contributorId)
		: null;

	return {
		document: {
			id: document.id,
			title: document.title,
			description: document.description,
			academicYear: academicYearLabel(document.academicYear),
			documentType: DOCUMENT_TYPE_LABELS[document.documentType],
			publishedAt: document.publishedAt.toISOString()
		},
		subject: { id: subject.id, name: subject.name },
		degree: degree && { id: degree.id, name: degree.name },
		university: university && { id: university.id, name: university.name },
		contributor,
		isContributor: locals.member !== null && locals.member.id === document.contributorId,
		isAdministrator: locals.member?.isAdministrator ?? false
	};
};
