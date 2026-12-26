import { expect, test } from '@playwright/test';

test('a reader opening the site sees a Spanish home page', async ({ page }) => {
	await page.goto('/');

	await expect(page.locator('html')).toHaveAttribute('lang', 'es');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Los apuntes de la UCO, abiertos a cualquiera'
	);
	await expect(page.getByText('Apuntes y material de clase hechos por estudiantes')).toBeVisible();
});
