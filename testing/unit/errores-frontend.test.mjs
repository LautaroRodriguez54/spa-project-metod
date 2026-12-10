import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { errorFromPath, errorPageFor } from '../../frontend/src/services/error-routing.ts';
import { ApiError } from '../../frontend/src/services/auth.ts';

test('clasifica errores de autenticación, permisos, servidor y conexión', () => {
  for (const [status, pagina] of [[401, 401], [403, 403], [500, 500], [503, 500], [0, 500]]) {
    assert.equal(errorPageFor(new ApiError('ejemplo', status)), pagina);
  }
  for (const status of [400, 404, 409, 422]) assert.equal(errorPageFor(new ApiError('ejemplo', status)), null);
  assert.equal(errorPageFor(new Error('error común')), null);
});

test('reconoce solo las rutas de error disponibles', () => {
  assert.equal(errorFromPath('/error/401'), 401);
  assert.equal(errorFromPath('/error/403/'), 403);
  assert.equal(errorFromPath('/error/500'), 500);
  for (const ruta of ['/', '/error/404', '/error/500/otra', '/error/401?x=1']) assert.equal(errorFromPath(ruta), null);
});

test('cada pantalla presenta su ilustración, explicación y acciones correspondientes', async () => {
  const root = fileURLToPath(new URL('../../frontend/', import.meta.url));
  const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
  const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const vite = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
  try {
    const { ErrorPage } = await vite.ssrLoadModule('/src/ErrorPage.tsx');
    const render = (code) => renderToStaticMarkup(React.createElement(ErrorPage, { code, onHome() {}, onLogin() {}, onRetry() {} }));
    const e401 = render(401), e403 = render(403), e500 = render(500);
    assert.match(e401, /Necesitás iniciar sesión/); assert.match(e401, /error_401\.jpg/); assert.match(e401, /Iniciar sesión ↗/);
    assert.match(e403, /No tenés acceso/); assert.match(e403, /error_403\.jpg/); assert.doesNotMatch(e403, /Iniciar sesión ↗|Reintentar ↗/);
    assert.match(e500, /Algo salió mal/); assert.match(e500, /error_500\.jpg/); assert.match(e500, /Reintentar ↗/);
    for (const pagina of [e401, e403, e500]) assert.match(pagina, /Volver al inicio/);
  } finally { await vite.close(); }
});
