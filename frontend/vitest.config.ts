import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

// Só lógica pura (sem Vue): ambiente node, sem montar o Nuxt.
export default defineConfig({
  resolve: {alias: {'@': fileURLToPath(new URL('./app', import.meta.url))}},
  test: {environment: 'node', include: ['app/**/*.test.ts', 'tests/**/*.test.ts']},
});
