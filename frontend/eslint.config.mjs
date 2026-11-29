// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
  {ignores: ['tests/e2e/test-results/**', 'playwright-report/**']},
  // Código gerado pelo shadcn-vue: segue o estilo de lá; só ajustamos o visual.
  {
    files: ['app/components/ui/**'],
    rules: {'vue/require-default-prop': 'off', '@typescript-eslint/no-explicit-any': 'off'},
  },
);
