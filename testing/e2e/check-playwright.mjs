import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

try {
  require.resolve('@playwright/test');
  console.log('Playwright está instalado. Agrega aquí los flujos E2E cuando el frontend tenga funcionalidades reales.');
} catch {
  console.error('Playwright aún no está instalado. La automatización E2E queda pendiente hasta tener flujos frontend reales.');
  process.exitCode = 1;
}
