// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
  {ignores: ['tests/e2e/test-results/**', 'playwright-report/**']},
  {
    rules: {
      // Prettier cuida da formatação (ele escreve <img />).
      'vue/html-self-closing': 'off',
      // Nomes em português de uma palavra só (Faixa, Exemplo) são claros aqui.
      'vue/multi-word-component-names': 'off',
      // Props opcionais tipadas em TS já são undefined por padrão.
      'vue/require-default-prop': 'off',
    },
  },
  // Código gerado pelo shadcn-vue: segue o estilo de lá; só ajustamos o visual.
  {files: ['app/components/ui/**'], rules: {'@typescript-eslint/no-explicit-any': 'off'}},
);
