import { defineConfig } from '@playwright/test';

// Nunca ejecutar los recorridos contra un servidor o una base de datos preexistentes.
if (process.env.SPA_E2E_ISOLATED !== 'spa_aislado_55443_3001_5174') {
  throw new Error('Ejecutá npm run test:e2e para iniciar el entorno aislado.');
}

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'list',
  outputDir: '../../test-results',
  use: { baseURL: 'http://127.0.0.1:5174', browserName: 'chromium', timezoneId: 'America/Argentina/Buenos_Aires', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
