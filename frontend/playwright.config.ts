import {defineConfig, devices} from '@playwright/test';

// As variáveis do Supabase local (npm run db:env) vão ao `generate` e ao navegador; sem o arquivo, o site mostra o estado de erro.
try {
  process.loadEnvFile('.env');
} catch {
  /* sem .env: segue sem as variáveis */
}

// Usa o Edge instalado (sem baixar navegador). No CI, `npx playwright install chromium` e channel padrão.
const channel = process.env.CI ? undefined : 'msedge';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.spec.ts',
  outputDir: 'tests/e2e/test-results',
  // Os testes leem e (nas próximas tarefas) criam agendamentos no mesmo banco: em paralelo disputariam os horários.
  workers: 1,
  // O HTML estático do `nuxt generate`, servido com os cabeçalhos de .output/public/_headers (igual à produção).
  webServer: {
    command: 'npm run generate && node tests/e2e/servidor.mjs .output/public 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
  use: {baseURL: 'http://127.0.0.1:3100'},
  projects: [
    {name: 'celular', use: {...devices['Pixel 7'], channel}},
    {name: 'desktop', use: {...devices['Desktop Chrome'], channel}},
  ],
});
