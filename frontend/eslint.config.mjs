// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt({ignores: ['tests/e2e/test-results/**', 'playwright-report/**']});
