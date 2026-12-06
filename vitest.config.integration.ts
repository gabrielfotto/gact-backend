import { config } from 'dotenv'
import { defineConfig } from 'vitest/config'

const envFile = config({ path: '.env.test' })

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		globals: true,
		root: './',
		include: ['**/*.integration-spec.ts'],
		fileParallelism: false,
		env: envFile.parsed,
	},
})
