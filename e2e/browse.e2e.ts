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
		page.getByText('Todavía nadie ha compartido documentos de esta asignatura')
	).toBeVisible();
});

test('a reader finds a Subject by name, without its accents', async ({ page }) => {
	const search = page.getByRole('searchbox', { name: 'Buscar en el catálogo' });

	// While writing, a suggestion opens the Subject.
	await expect(async () => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await search.fill('calculo');
		await page.getByRole('link', { name: 'Cálculo' }).click({ timeout: 1000 });
	}).toPass();
	await expect(page).toHaveURL('/asignaturas/gii-calculo');

	// With Enter, every match is on a page of its own.
	await search.fill('sistemas');
	await search.press('Enter');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Resultados de «sistemas»');
	await expect(page.getByRole('main').getByRole('listitem')).toHaveText([
		/^Sistemas Inteligentes/,
		/^Sistemas Operativos/
	]);

	await page.goto('/buscar?q=nada+parecido');
	await expect(page.getByRole('main')).toContainText('Ningún grado ni asignatura coincide');
});
