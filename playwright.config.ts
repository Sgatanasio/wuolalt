import { defineConfig } from '@playwright/test';

// E2E_PORT lets several checkouts run the end-to-end tests at once.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	// The server reads the visitor's IP address from this header (ADDRESS_HEADER in e2e/serve.ts).
	use: { extraHTTPHeaders: { 'x-e2e-address': '127.0.0.1' } },
	webServer: {
		command: 'pnpm build && node e2e/serve.ts',
		port,
		reuseExistingServer: !process.env.CI
	}
});
