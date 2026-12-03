import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolve os path aliases do tsconfig.json, inclusive os gerados por
  // `nest g library`. Requer Vite 8, que já traz essa opção.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
