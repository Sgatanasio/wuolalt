// Signing in as a new Member from a Playwright test.
import { expect, type Page } from '@playwright/test';
import { signInCodeSentTo } from './outbox.ts';

let members = 0;

/** Opens an account with a new address and Public Name, and leaves the page signed in. */
export async function openAccount(page: Page): Promise<{ email: string; publicName: string }> {
	members += 1;
	const unique = `${Date.now()}-${process.pid}-${members}`;
	const email = `e2e-${unique}@uco.es`;
	const publicName = `Estudiante ${unique}`;

	await page.goto('/entrar');
	await page.getByLabel('Correo @uco.es').fill(email);
	await page.getByRole('button', { name: 'Enviarme un código' }).click();
	await page.getByLabel('Código').fill(await signInCodeSentTo(email));
	await page.getByRole('button', { name: 'Entrar' }).click();
	await page.getByLabel('Nombre público').fill(publicName);
	await page.getByRole('button', { name: 'Abrir mi cuenta' }).click();
	await expect(page.getByRole('banner')).toContainText(publicName);
	return { email, publicName };
}
