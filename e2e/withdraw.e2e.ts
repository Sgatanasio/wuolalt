import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { openAccount } from './member.ts';

test('a Contributor withdraws their Document after a warning, and its link says only that', async ({
	page
}) => {
	await openAccount(page);
	const title = `Apuntes que se retiran ${Date.now()}`;
	const pdf = await PDFDocument.create();
	pdf.addPage().drawText('Derivadas');
	await page.goto('/publicar', { waitUntil: 'networkidle' });
	await page.getByLabel('Archivo PDF').setInputFiles({
		name: 'apuntes.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from(await pdf.save())
	});
	await page.getByLabel('Título').fill(title);
	await page.getByLabel('Asignatura').selectOption({ label: 'Cálculo' });
	await page.getByLabel('Curso académico').selectOption({ label: '2025–26' });
	await page.getByLabel('Tipo de documento').selectOption({ label: 'Apuntes' });
	await page.getByLabel(/tengo derecho a compartir/).check();
	await page.getByRole('button', { name: 'Publicar' }).click();
	await expect(page).toHaveURL(/\/documentos\/[0-9a-f-]{36}$/);
	const documentUrl = page.url();
	const pdfUrl = `${documentUrl}/pdf`;
	expect((await page.request.get(pdfUrl)).status()).toBe(200);
	await expect(async () => {
		await page.goto('/asignaturas/gii-calculo');
		await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });

	await page.goto(documentUrl);
	await page.getByRole('link', { name: 'Retirar el documento' }).click();
	await expect(page.getByRole('main')).toContainText('no se puede deshacer');
	await page.getByRole('button', { name: 'Retirar para siempre' }).click();

	// The link now says only that the Document was withdrawn, and the PDF is no longer served.
	await expect(page).toHaveURL(documentUrl);
	await expect(page.getByRole('main')).toContainText('Este documento se ha retirado.');
	await expect(page.getByRole('main')).not.toContainText(title);
	expect((await page.request.get(documentUrl)).status()).toBe(410);
	expect((await page.request.get(pdfUrl)).status()).toBe(404);
	expect((await page.request.get(`${documentUrl}/descargar`)).status()).toBe(404);

	// After the worker's next pass, it has left the Subject's list.
	await expect(async () => {
		await page.goto('/asignaturas/gii-calculo');
		await expect(page.getByRole('link', { name: title })).toHaveCount(0, { timeout: 1000 });
	}).toPass({ timeout: 15_000 });
});

test('only the Contributor is offered to withdraw a Document', async ({ browser }) => {
	const contributor = await browser.newPage();
	await openAccount(contributor);
	const pdf = await PDFDocument.create();
	pdf.addPage();
	await contributor.goto('/publicar', { waitUntil: 'networkidle' });
	await contributor.getByLabel('Archivo PDF').setInputFiles({
		name: 'apuntes.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from(await pdf.save())
	});
	await contributor.getByLabel('Título').fill(`Ajeno ${Date.now()}`);
	await contributor.getByLabel('Asignatura').selectOption({ label: 'Cálculo' });
	await contributor.getByLabel('Curso académico').selectOption({ label: '2025–26' });
	await contributor.getByLabel('Tipo de documento').selectOption({ label: 'Apuntes' });
	await contributor.getByLabel(/tengo derecho a compartir/).check();
	await contributor.getByRole('button', { name: 'Publicar' }).click();
	await expect(contributor).toHaveURL(/\/documentos\/[0-9a-f-]{36}$/);
	const documentUrl = contributor.url();

	const reader = await browser.newPage();
	await openAccount(reader);
	await reader.goto(documentUrl);
	await expect(reader.getByRole('link', { name: 'Retirar el documento' })).toHaveCount(0);
	expect((await reader.request.get(`${documentUrl}/retirar`)).status()).toBe(403);
});
