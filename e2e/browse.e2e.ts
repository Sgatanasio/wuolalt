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

	// Sistemas Operativos is in e2e/catalogue.json for this test alone: no other test publishes
	// into it or moves a Document there, so it stays empty whatever order the tests run in.
	await page.getByRole('link', { name: 'Sistemas Operativos' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sistemas Operativos');
	await expect(
		page.getByText('Todavía nadie ha compartido documentos de esta asignatura.')
	).toBeVisible();
});
