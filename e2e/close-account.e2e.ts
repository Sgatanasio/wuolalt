import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { openAccount } from './member.ts';
import { signInCodeSentTo } from './outbox.ts';

test('a Member closes their account after a warning, and their Document stays with no Contributor', async ({
	page
}) => {
	const { email, publicName } = await openAccount(page);
	const title = `Apuntes que se quedan ${Date.now()}`;
	const pdf = await PDFDocument.create();
	pdf.addPage().drawText('Integrales');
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
	await expect(async () => {
		await page.goto('/asignaturas/gii-calculo');
		await expect(page.getByRole('listitem').filter({ hasText: title })).toContainText(publicName, {
			timeout: 1000
		});
	}).toPass({ timeout: 15_000 });

	await page.goto('/mis-documentos');
	await page.getByRole('link', { name: 'Cerrar mi cuenta' }).click();
	await expect(page.getByRole('main')).toContainText('seguirán publicados sin contribuidor');
	await expect(page.getByRole('main')).toContainText('ya no podrás retirarlos');
	await page.getByRole('button', { name: 'Cerrar mi cuenta para siempre' }).click();

	// At once: signed out, and the Document's own page no longer shows the Public Name.
	await expect(page.getByRole('main')).toContainText('Tu cuenta se ha cerrado.');
	await expect(page.getByRole('banner')).not.toContainText(publicName);
	await page.goto(documentUrl);
	await expect(page.getByRole('main')).toContainText(title);
	await expect(page.getByRole('main')).not.toContainText(publicName);

	// After the worker's next pass, the Public Name has left the Subject's list.
	await expect(async () => {
		await page.goto('/asignaturas/gii-calculo');
		const listed = page.getByRole('listitem').filter({ hasText: title });
		await expect(listed).toContainText('Sin contribuidor', { timeout: 1000 });
		await expect(listed).not.toContainText(publicName, { timeout: 1000 });
	}).toPass({ timeout: 15_000 });

	// The same address can open a new account, and gets to choose a Public Name again.
	await page.goto('/entrar', { waitUntil: 'networkidle' });
	await page.getByLabel('Correo @uco.es').fill(email);
	await page.getByRole('button', { name: 'Enviarme un código' }).click();
	await page.getByLabel('Código').fill(await signInCodeSentTo(email));
	await page.getByRole('button', { name: 'Entrar' }).click();
	const returning = `Vuelve ${Date.now()}`;
	await page.getByLabel('Nombre público').fill(returning);
	await page.getByRole('button', { name: 'Abrir mi cuenta' }).click();
	await expect(page.getByRole('banner')).toContainText(returning);
});
