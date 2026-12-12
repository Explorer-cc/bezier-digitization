import { defineConfig } from '@playwright/test';

const baseURL = `http://127.0.0.1:5189${process.env.BASE_PATH ?? ''}/`;
const server = process.env.E2E_PREVIEW === '1' ? 'preview' : 'dev';

export default defineConfig({
	testDir: './tests',
	testMatch: '**/*.e2e.ts',
	timeout: 60_000,
	use: {
		baseURL,
		viewport: { width: 1500, height: 1080 },
		screenshot: 'only-on-failure'
	},
	webServer: {
		command: `pnpm ${server} --host 127.0.0.1 --port 5189 --strictPort`,
		url: baseURL
	}
});
