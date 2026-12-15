// Streams a Published Document's PDF from the bucket through web. There is never a redirect to
// the bucket or a link into it, so a Withdrawn Document's PDF stops being served at once.
import { error } from '@sveltejs/kit';
import { documentPublishing } from './web';

export async function pdfResponse(
	id: string,
	disposition: 'inline' | 'attachment'
): Promise<Response> {
	const publishing = documentPublishing();
	const document = await publishing.document(id);
	if (document?.state !== 'published') error(404, 'No existe ese documento.');
	const pdf = await publishing.openPdf(id);
	if (!pdf) error(404, 'No existe ese documento.');

	return new Response(pdf, {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': contentDisposition(disposition, `${document.title}.pdf`),
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff'
		}
	});
}

/** A Content-Disposition header with the file name in UTF-8 (RFC 6266) and an ASCII fallback. */
function contentDisposition(disposition: string, filename: string): string {
	// eslint-disable-next-line no-control-regex
	const safe = filename.replace(/[\u0000-\u001f\u007f"\\/]/g, '_');
	const ascii = safe.normalize('NFD').replace(/[^\x20-\x7e]/g, '');
	return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
