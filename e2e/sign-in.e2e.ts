import { expect, test } from '@playwright/test';
import { signInCodeSentTo } from './outbox';

test('a student opens an account with the emailed code, then signs out', async ({ page }) => {
	const email = `e2e-${Date.now()}@uco.es`;
	const publicName = `Estudiante ${Date.now()}`;

	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Entrar' }).click();
	await page.getByLabel('Correo @uco.es').fill(email);
	await page.getByRole('button', { name: 'Enviarme un código' }).click();
	await expect(page.getByText(`Te hemos enviado un código a ${email}`)).toBeVisible();

	await page.getByLabel('Código').fill(await signInCodeSentTo(email));
	await page.getByRole('button', { name: 'Entrar' }).click();

	await expect(page.getByText('Tu nombre público no se podrá cambiar nunca')).toBeVisible();
	await expect(page.getByText(/si pierdes el acceso a tu correo/i)).toBeVisible();
	await expect(
		page.getByRole('main').getByRole('link', { name: 'aviso de privacidad' })
	).toHaveAttribute('href', '/privacidad');
	await page.getByLabel('Nombre público').fill(publicName);
	await page.getByRole('button', { name: 'Abrir mi cuenta' }).click();

	await expect(page).toHaveURL('/');
	await expect(page.getByRole('banner')).toContainText(publicName);

	await page.getByRole('button', { name: 'Salir' }).click();
	await expect(page.getByRole('banner').getByRole('link', { name: 'Entrar' })).toBeVisible();
	await expect(page.getByRole('banner')).not.toContainText(publicName);
});

test('an address outside @uco.es is refused with a clear message', async ({ page }) => {
	// Wait for hydration, which empties fields filled before it.
	await page.goto('/entrar', { waitUntil: 'networkidle' });
	await page.getByLabel('Correo @uco.es').fill('ana@gmail.com');
	await page.getByRole('button', { name: 'Enviarme un código' }).click();

	await expect(
		page.getByText('Por ahora solo se pueden abrir cuentas con una dirección @uco.es.')
	).toBeVisible();
});
