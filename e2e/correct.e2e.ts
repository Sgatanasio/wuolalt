import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { openAccount } from './member.ts';

async function publish(page: Page, title: string): Promise<void> {
	const pdf = await PDFDocument.create();
	pdf.addPage().drawText('Listas y árboles');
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
}

test('a Contributor finds their Document in their list and corrects it', async ({ page }) => {
	await openAccount(page);
	const title = `Apuntes mal clasificados ${Date.now()}`;
	await publish(page, title);

	await page.getByRole('banner').getByRole('link', { name: 'Mis documentos' }).click();
	await page.getByRole('link', { name: `Corregir «${title}»` }).click();
	await page.waitForLoadState('networkidle');
	const corrected = `${title}, corregidos`;
	await page.getByLabel('Título').fill(corrected);
	await page.getByLabel('Asignatura').selectOption({ label: 'Estructuras de Datos' });
	await page.getByRole('button', { name: 'Guardar' }).click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText(corrected);
	await expect(
		page.getByRole('main').getByRole('link', { name: 'Estructuras de Datos' })
	).toBeVisible();
	await expect(page.getByRole('main')).toContainText('2025–26');

	// After the worker's next pass, the new Subject lists it and the old one doesn't.
	await expect(async () => {
		await page.goto('/asignaturas/gii-estructuras-de-datos');
		await expect(page.getByRole('link', { name: corrected })).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });
	await page.goto('/asignaturas/gii-calculo');
	await expect(page.getByRole('link', { name: title, exact: true })).toHaveCount(0);
});

test("another Member can't correct someone else's Document", async ({ browser }) => {
	const contributor = await browser.newPage();
	await openAccount(contributor);
	await publish(contributor, `Apuntes ajenos ${Date.now()}`);
	const documentUrl = contributor.url();

	const other = await browser.newPage();
	await openAccount(other);
	await other.goto(documentUrl);
	await expect(other.getByRole('link', { name: 'Corregir' })).toHaveCount(0);
	const response = await other.goto(`${documentUrl}/corregir`);
	expect(response?.status()).toBe(404);
});
