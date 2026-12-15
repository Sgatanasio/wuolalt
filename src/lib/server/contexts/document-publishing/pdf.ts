// Checking a PDF before it is Published, and removing the fields that may name a real person.
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';

export const MAX_PDF_BYTES = 50 * 1024 * 1024;

export type PdfRefusal = 'not-a-pdf' | 'too-large' | 'encrypted';

export async function preparePdf(
	bytes: Uint8Array
): Promise<{ ok: true; pdf: Uint8Array } | { ok: false; reason: PdfRefusal }> {
	if (bytes.length > MAX_PDF_BYTES) return { ok: false, reason: 'too-large' };
	if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-')
		return { ok: false, reason: 'not-a-pdf' };
	let pdf: PDFDocument;
	try {
		pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
		if (pdf.isEncrypted) return { ok: false, reason: 'encrypted' };
		if (pdf.getPageCount() === 0) return { ok: false, reason: 'not-a-pdf' };
	} catch {
		return { ok: false, reason: 'not-a-pdf' };
	}
	stripAuthorAndCreator(pdf);
	return { ok: true, pdf: await pdf.save() };
}

/**
 * Removes the author and creator from the document information, and the XMP metadata, which
 * repeats them. Everything else is kept as it is.
 */
function stripAuthorAndCreator(pdf: PDFDocument): void {
	const info = pdf.context.lookup(pdf.context.trailerInfo.Info);
	if (info instanceof PDFDict) {
		info.delete(PDFName.of('Author'));
		info.delete(PDFName.of('Creator'));
	}
	pdf.catalog.delete(PDFName.of('Metadata'));
}
