import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { appointAdministrator } from './administrator.ts';
import { openAccount } from './member.ts';
import { lastMessageTo } from './outbox.ts';

/** Publishes a Document under Cálculo as the signed-in Member, and leaves the page on it. */
async function publish(page: Page, title: string): Promise<string> {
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
	return page.url();
}

/** The message with this subject the worker sends to `email` on its next pass. */
async function messageTo(email: string, subject: string): Promise<{ text: string }> {
	let text = '';
	await expect(async () => {
		const message = await lastMessageTo(email);
		expect(message.subject).toBe(subject);
		text = message.text;
	}).toPass({ timeout: 15_000 });
	return { text };
}

/** A new Member appointed Administrator, signed in on a page of their own. */
async function administrator(page: Page): Promise<void> {
	const { email } = await openAccount(page);
	appointAdministrator(email);
}

test("an Administrator corrects another Member's Document's classification, and its Contributor is told", async ({
	browser
}) => {
	const contributor = await browser.newPage();
	const { email } = await openAccount(contributor);
	const title = `Apuntes mal clasificados ${Date.now()}`;
	const documentUrl = await publish(contributor, title);

	const page = await browser.newPage();
	await administrator(page);
	await page.goto(documentUrl, { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Administrar el documento' }).click();
	await page.getByLabel('Asignatura').selectOption({ label: 'Estructuras de Datos' });
	await page.getByLabel('Tipo de documento').selectOption({ label: 'Ejercicios' });
	await page.getByRole('button', { name: 'Guardar la clasificación' }).click();

	await expect(page).toHaveURL(documentUrl);
	await expect(
		page.getByRole('main').getByRole('link', { name: 'Estructuras de Datos' })
	).toBeVisible();
	await expect(page.getByRole('main')).toContainText('Ejercicios');

	const message = await messageTo(email, 'Se ha corregido uno de tus documentos de wuolalt');
	expect(message.text).toContain(title);
	expect(message.text).toContain('Estructuras de Datos');
});

test("an Administrator withdraws another Member's Document with a reason, which the Contributor is sent", async ({
	browser
}) => {
	const contributor = await browser.newPage();
	const { email } = await openAccount(contributor);
	const title = `Apuntes que retira un administrador ${Date.now()}`;
	const documentUrl = await publish(contributor, title);
	const reason = 'Copia un libro con derechos de autor.';

	const page = await browser.newPage();
	await administrator(page);
	await page.goto(documentUrl, { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Administrar el documento' }).click();
	await page.getByLabel(/^Motivo/).fill(reason);
	await page.getByRole('button', { name: 'Retirar para siempre' }).click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Documento retirado');
	await expect(page.getByRole('main')).toContainText(reason);
	expect((await page.request.get(documentUrl)).status()).toBe(410);

	const message = await messageTo(email, 'Se ha retirado uno de tus documentos de wuolalt');
	expect(message.text).toContain(title);
	expect(message.text).toContain(reason);
});

test('an Administrator is told when the reason is too long, and nothing is withdrawn', async ({
	browser
}) => {
	const contributor = await browser.newPage();
	await openAccount(contributor);
	const documentUrl = await publish(contributor, `Apuntes con motivo largo ${Date.now()}`);

	const page = await browser.newPage();
	await administrator(page);
	await page.goto(`${documentUrl}/administrar`, { waitUntil: 'networkidle' });
	await page.getByLabel(/^Motivo/).fill('a'.repeat(2001));
	await page.getByRole('button', { name: 'Retirar para siempre' }).click();

	await expect(page.getByRole('alert')).toHaveText(
		'El motivo no puede tener más de 2000 caracteres.'
	);
	await expect(page.getByLabel(/^Motivo/)).toHaveValue('a'.repeat(2001));
	expect((await page.request.get(documentUrl)).status()).toBe(200);
});

test('a Member who is not an Administrator cannot open the Administrator page', async ({
	browser
}) => {
	const contributor = await browser.newPage();
	await openAccount(contributor);
	const documentUrl = await publish(contributor, `Apuntes ajenos ${Date.now()}`);

	const other = await browser.newPage();
	await openAccount(other);
	await other.goto(documentUrl);
	await expect(other.getByRole('link', { name: 'Administrar el documento' })).toHaveCount(0);
	expect((await other.goto(`${documentUrl}/administrar`))?.status()).toBe(403);
});
