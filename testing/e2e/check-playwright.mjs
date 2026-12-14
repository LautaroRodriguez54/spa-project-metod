import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
try {
  require.resolve('@playwright/test');
  console.log('Playwright está instalado. Ejecutá npm run test:e2e para iniciar el entorno aislado y las pruebas.');
} catch {
  console.error('Instalá las dependencias con npm install y el navegador con npx playwright install chromium.');
  process.exitCode = 1;
}
