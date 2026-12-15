import { defineConfig } from '@playwright/test';

// E2E_PORT lets several checkouts run the end-to-end tests at once.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	webServer: {
		command: 'pnpm build && node e2e/serve.ts',
		port,
		reuseExistingServer: !process.env.CI
	}
});
