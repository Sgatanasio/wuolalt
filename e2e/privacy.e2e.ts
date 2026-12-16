import { expect, test } from '@playwright/test';

test('a reader reaches the privacy notice from the footer of any page', async ({ page }) => {
	await page.goto('/');

	await page.getByRole('contentinfo').getByRole('link', { name: 'Privacidad' }).click();

	await expect(page).toHaveURL('/privacidad');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aviso de privacidad');
	await expect(
		page.getByRole('contentinfo').getByRole('link', { name: 'Privacidad' })
	).toBeVisible();
});

test('the privacy notice names each service and what it keeps', async ({ page }) => {
	await page.goto('/privacidad');

	for (const service of ['Cloudflare', 'Brevo', 'Scaleway']) {
		await expect(page.getByRole('heading', { level: 3, name: service })).toBeVisible();
	}
});

test('the privacy notice states the 24-hour erasure promise and Brevo’s own erasure time', async ({
	page
}) => {
	await page.goto('/privacidad');

	await expect(page.getByText(/en un plazo máximo de 24 horas/).first()).toBeVisible();
	await expect(page.getByText(/hasta 72 horas/)).toBeVisible();
});

test('the privacy notice says the hashes kept for the sign-in rate limits last one hour', async ({
	page
}) => {
	await page.goto('/privacidad');

	await expect(page.getByText(/guardamos durante una hora una huella \(hash\)/)).toBeVisible();
	await expect(page.getByText(/dirección IP, para limitar cuántos códigos/)).toBeVisible();
});

test('the privacy notice says a closed account’s address is kept at most 24 hours, only to erase Brevo’s logs', async ({
	page
}) => {
	await page.goto('/privacidad');

	await expect(
		page.getByText(
			'tu correo se guarda aparte durante un máximo de 24 horas, solo para pedir a Brevo que borre sus registros de tu dirección'
		)
	).toBeVisible();
});
