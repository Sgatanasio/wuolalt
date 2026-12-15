// Signing in as a new Member from a Playwright test.
import { expect, type Page } from '@playwright/test';
import { signInCodeSentTo } from './outbox.ts';

let members = 0;

/**
 * Opens an account with a new address and Public Name, and leaves the page signed in. The page
 * also gets an IP address of its own (the header e2e/serve.ts names in ADDRESS_HEADER), so tests
 * don't share the limit of 10 codes per IP address an hour.
 */
export async function openAccount(page: Page): Promise<{ email: string; publicName: string }> {
	members += 1;
	const unique = `${Date.now()}-${process.pid}-${members}`;
	const email = `e2e-${unique}@uco.es`;
	const publicName = `Estudiante ${unique}`;

	await page.setExtraHTTPHeaders({
		'x-e2e-address': `10.${(process.pid >> 8) & 255}.${process.pid & 255}.${members % 256}`
	});
	// Wait for hydration, which empties fields filled before it.
	await page.goto('/entrar', { waitUntil: 'networkidle' });
	await page.getByLabel('Correo @uco.es').fill(email);
	await page.getByRole('button', { name: 'Enviarme un código' }).click();
	await page.getByLabel('Código').fill(await signInCodeSentTo(email));
	await page.getByRole('button', { name: 'Entrar' }).click();
	await page.getByLabel('Nombre público').fill(publicName);
	await page.getByRole('button', { name: 'Abrir mi cuenta' }).click();
	await expect(page.getByRole('banner')).toContainText(publicName);
	return { email, publicName };
}
