// Checking a PDF before it is Published.
import { PDFDocument } from 'pdf-lib';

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
	return { ok: true, pdf: bytes };
}
