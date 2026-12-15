import { defineConfig } from '@playwright/test';

// E2E_PORT lets several checkouts run the end-to-end tests at once.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	use: { baseURL: `http://localhost:${port}` },
	webServer: {
		// Starts PostgreSQL in Docker, builds the app and serves it (e2e/serve.ts).
		command: 'node e2e/serve.ts',
		url: `http://localhost:${port}`,
		timeout: 240_000,
		reuseExistingServer: !process.env.CI
	}
});
