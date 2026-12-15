import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	webServer: {
		command: 'pnpm build && node e2e/serve.ts',
		port: 4173,
		reuseExistingServer: !process.env.CI
	}
});
