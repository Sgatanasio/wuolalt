// Contexts may use each other only through their public entry point (docs/architecture.md).
// These tests run the project's real ESLint config on throwaway files written into the tree,
// because the type-aware parser and the import resolver both need files that exist.
import { ESLint } from 'eslint';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

const INTERNAL = '__boundaries-test-internal__';
const internalFiles = ['document-publishing', 'discovery', 'membership'].map((context) =>
	path.resolve('src/lib/server/contexts', context, `${INTERNAL}.ts`)
);
const written: string[] = [];

beforeAll(async () => {
	for (const file of internalFiles) await writeFile(file, 'export const x = 1;\n');
});

afterAll(async () => {
	for (const file of internalFiles) await rm(file, { force: true });
	await rm(path.resolve('src/routes/__boundaries-test__'), { recursive: true, force: true });
});

afterEach(async () => {
	for (const file of written.splice(0)) await rm(file, { force: true });
});

/** Writes `code` to `filePath`, lints it, and returns the boundary errors. */
async function boundaryErrors(filePath: string, code: string) {
	const file = path.resolve(filePath);
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, code);
	written.push(file);
	const [result] = await eslint.lintFiles([file]);
	expect(result.messages.filter((m) => m.fatal)).toEqual([]);
	return result.messages.filter((m) => m.ruleId?.startsWith('boundaries/'));
}

describe('context boundaries', () => {
	it("refuses an import of another context's internals", async () => {
		const errors = await boundaryErrors(
			'src/lib/server/contexts/discovery/__boundaries-test-a__.ts',
			`import { x } from '../document-publishing/${INTERNAL}';\nexport const y = x;\n`
		);

		expect(errors).toHaveLength(1);
		expect(errors[0].severity).toBe(2);
	});

	it("allows an import of another context's public entry point", async () => {
		const errors = await boundaryErrors(
			'src/lib/server/contexts/discovery/__boundaries-test-b__.ts',
			`import * as documentPublishing from '../document-publishing';\nexport const y = documentPublishing;\n`
		);

		expect(errors).toEqual([]);
	});

	it('allows a context to import its own internals', async () => {
		const errors = await boundaryErrors(
			'src/lib/server/contexts/discovery/__boundaries-test-c__.ts',
			`import { x } from './${INTERNAL}';\nexport const y = x;\n`
		);

		expect(errors).toEqual([]);
	});

	it("refuses code outside the contexts importing a context's internals", async () => {
		const errors = await boundaryErrors(
			'src/routes/__boundaries-test__/+page.server.ts',
			`import { x } from '#lib/server/contexts/membership/${INTERNAL}.ts';\nexport const y = x;\n`
		);

		expect(errors).toHaveLength(1);
	});
});
