// PDFs for tests.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

/** A one-page PDF. Give `author` and `creator` to fill those fields of its document information. */
export async function makePdf(fields: { author?: string; creator?: string } = {}) {
	const pdf = await PDFDocument.create();
	pdf.addPage().drawText('Apuntes de prueba');
	if (fields.author) pdf.setAuthor(fields.author);
	if (fields.creator) pdf.setCreator(fields.creator);
	return await pdf.save();
}

/** A PDF encrypted by qpdf (AES-256, empty user password), as many PDFs that restrict copying are. */
export function encryptedPdf(): Uint8Array {
	return new Uint8Array(readFileSync(path.join(import.meta.dirname, 'encrypted.pdf')));
}
