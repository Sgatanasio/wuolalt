import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { openAccount } from './member.ts';

async function pdfWithAuthor(author: string): Promise<Buffer> {
	const pdf = await PDFDocument.create();
	pdf.addPage().drawText('Límites y continuidad');
	pdf.setAuthor(author);
	pdf.setCreator(author);
	return Buffer.from(await pdf.save());
}

test('a Member publishes a PDF, and a reader previews and downloads it', async ({ page }) => {
	const { publicName } = await openAccount(page);
	const title = `Apuntes de Cálculo ${Date.now()}`;

	await page.getByRole('banner').getByRole('link', { name: 'Publicar' }).click();
	await page.getByLabel('Archivo PDF').setInputFiles({
		name: 'calculo.pdf',
		mimeType: 'application/pdf',
		buffer: await pdfWithAuthor('Ana García López')
	});
	await page.getByLabel('Título').fill(title);
	await page.getByLabel('Descripción').fill('Tema 1: límites y continuidad.');
	await page.getByLabel('Asignatura').selectOption({ label: 'Cálculo' });
	await page.getByLabel('Curso académico').selectOption({ label: '2025–26' });
	await page.getByLabel('Tipo de documento').selectOption({ label: 'Apuntes' });
	await page.getByLabel(/tengo derecho a compartir/).check();
	await page.getByRole('button', { name: 'Publicar' }).click();

	await expect(page).toHaveURL(/\/documentos\/[0-9a-f-]{36}$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
	await expect(page.getByRole('main')).toContainText('Tema 1: límites y continuidad.');
	await expect(page.getByRole('main')).toContainText('2025–26');
	await expect(page.getByRole('main')).toContainText('Apuntes');
	await expect(page.getByRole('main')).toContainText(publicName);
	await expect(page.getByRole('main')).toContainText('Grado en Ingeniería Informática');
	await expect(page.getByRole('main').getByRole('link', { name: 'Cálculo' })).toHaveAttribute(
		'href',
		'/asignaturas/gii-calculo'
	);

	// After the worker's next pass, the Subject's list shows it.
	const documentUrl = page.url();
	await expect(async () => {
		await page.goto('/asignaturas/gii-calculo');
		const item = page.getByRole('listitem').filter({ hasText: title });
		await expect(item.getByText('Apuntes', { exact: true })).toBeVisible({ timeout: 1000 });
		await expect(item.getByText('2025–26', { exact: true })).toBeVisible({ timeout: 1000 });
		await expect(item.getByText(publicName, { exact: true })).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });
	await page.getByRole('link', { name: title }).click();
	await expect(page).toHaveURL(documentUrl);

	// Preview opens the PDF inline, streamed by the site itself: no redirect to the bucket.
	const previewHref = await page.getByRole('link', { name: 'Ver el PDF' }).getAttribute('href');
	const preview = await page.request.get(previewHref!, { maxRedirects: 0 });
	expect(preview.status()).toBe(200);
	expect(preview.headers()['content-type']).toBe('application/pdf');
	expect(preview.headers()['content-disposition']).toMatch(/^inline/);
	expect((await preview.body()).subarray(0, 5).toString()).toBe('%PDF-');

	const downloadHref = await page.getByRole('link', { name: 'Descargar' }).getAttribute('href');
	expect((await page.request.get(downloadHref!, { maxRedirects: 0 })).status()).toBe(200);

	const downloading = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Descargar' }).click();
	const download = await downloading;
	expect(download.suggestedFilename()).toBe(`${title}.pdf`);
	const saved = await PDFDocument.load(await readFile(await download.path()), {
		updateMetadata: false
	});
	expect(saved.getAuthor()).toBeUndefined();
	expect(saved.getCreator()).toBeUndefined();
});

test('publishing needs a Member', async ({ page }) => {
	await page.goto('/publicar');
	await expect(page).toHaveURL('/entrar');
});

test('a file that is not a PDF is refused with a clear message', async ({ page }) => {
	await openAccount(page);
	await page.goto('/publicar', { waitUntil: 'networkidle' });
	await page.getByLabel('Archivo PDF').setInputFiles({
		name: 'apuntes.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('esto no es un PDF')
	});
	await page.getByLabel('Título').fill('No es un PDF');
	await page.getByLabel('Asignatura').selectOption({ label: 'Cálculo' });
	await page.getByLabel('Curso académico').selectOption({ label: '2025–26' });
	await page.getByLabel('Tipo de documento').selectOption({ label: 'Apuntes' });
	await page.getByLabel(/tengo derecho a compartir/).check();
	await page.getByRole('button', { name: 'Publicar' }).click();

	await expect(page.getByRole('alert')).toHaveText('El archivo no es un PDF válido.');
	await expect(page.getByLabel('Título')).toHaveValue('No es un PDF');
});

test('a file larger than the server takes is refused with the same message as any file over 50 MB', async ({
	page
}) => {
	// Larger than BODY_SIZE_LIMIT (60M), so the server refuses the request body itself. Playwright
	// sends files this large only from disk.
	const dir = await mkdtemp(path.join(tmpdir(), 'wuolalt-e2e-'));
	const file = path.join(dir, 'enorme.pdf');
	await writeFile(file, Buffer.alloc(61 * 1024 * 1024));
	try {
		await openAccount(page);
		await page.goto('/publicar', { waitUntil: 'networkidle' });
		await page.getByLabel('Archivo PDF').setInputFiles(file);
		await page.getByLabel('Título').fill('Demasiado grande');
		await page.getByLabel('Asignatura').selectOption({ label: 'Cálculo' });
		await page.getByLabel('Curso académico').selectOption({ label: '2025–26' });
		await page.getByLabel('Tipo de documento').selectOption({ label: 'Apuntes' });
		await page.getByLabel(/tengo derecho a compartir/).check();
		await page.getByRole('button', { name: 'Publicar' }).click();

		await expect(page.getByRole('alert')).toHaveText('El archivo pesa más de 50 MB.');
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test('publishing from an empty Subject starts with that Subject chosen', async ({ page }) => {
	await openAccount(page);

	await page.goto('/asignaturas/gii-sistemas-operativos');
	await page.getByRole('link', { name: 'Publicar un documento' }).click();

	await expect(page.getByLabel('Asignatura')).toHaveValue('gii-sistemas-operativos');
});
