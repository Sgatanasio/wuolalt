import { expect, test } from '@playwright/test';

test('a reader browses from the University to a Subject with no Documents', async ({ page }) => {
	// The worker's first pass copies the catalogue into Discovery as the server starts.
	await expect(async () => {
		await page.goto('/');
		await page.getByRole('link', { name: 'Universidad de Córdoba' }).click({ timeout: 1000 });
	}).toPass();

	await page.getByRole('link', { name: 'Grado en Ingeniería Informática' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Grado en Ingeniería Informática'
	);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText([
		'1.º curso',
		'2.º curso',
		'Sin curso asignado'
	]);

	await page.getByRole('link', { name: 'Estructuras de Datos' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Estructuras de Datos');
	await expect(
		page.getByText('Todavía nadie ha compartido documentos de esta asignatura.')
	).toBeVisible();
});
