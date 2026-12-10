import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthApi, ApiError } from '../../frontend/src/services/auth.ts';

const user = { id: 1, nombre: 'Ana', apellido: 'Prueba', email: 'ana@example.test', rol: 'CLIENTE', activo: true };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('login usa el endpoint correcto, envía credenciales y devuelve el usuario', async () => {
  let request;
  const api = createAuthApi(async (url, options) => { request = { url, options }; return json(user); });
  assert.deepEqual(await api.login('ana@example.test', 'prueba123'), user);
  assert.equal(request.url, '/api/auth/login');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(request.options.body), { email: 'ana@example.test', password: 'prueba123' });
});

test('registro envía solamente los datos de cliente', async () => {
  let request;
  const api = createAuthApi(async (url, options) => { request = { url, options }; return json(user, 201); });
  await api.registrar({ nombre: 'Ana', apellido: 'Prueba', email: 'ana@example.test', password: 'prueba123' });
  assert.equal(request.url, '/api/usuarios');
  assert.deepEqual(JSON.parse(request.options.body), { nombre: 'Ana', apellido: 'Prueba', email: 'ana@example.test', password: 'prueba123' });
});

test('sesión ausente devuelve null; un error de servidor no se confunde con ausencia', async () => {
  assert.equal(await createAuthApi(async () => json({ error: { message: 'No autenticado.' } }, 401)).sesion(), null);
  await assert.rejects(createAuthApi(async () => json({ error: { message: 'Error interno.' } }, 500)).sesion(), (error) => error instanceof ApiError && error.status === 500);
});

test('se propagan errores del servidor y se informa la falta de conexión', async () => {
  await assert.rejects(createAuthApi(async () => json({ error: { message: 'Credenciales inválidas.' } }, 401)).login('a', 'b'), /Credenciales inválidas/);
  await assert.rejects(createAuthApi(async () => { throw new TypeError('offline'); }).login('a', 'b'), /No se pudo conectar/);
});

test('logout usa POST con la cookie de la sesión', async () => {
  let request;
  const api = createAuthApi(async (url, options) => { request = { url, options }; return json({ mensaje: 'Sesión cerrada' }); });
  await api.logout();
  assert.equal(request.url, '/api/auth/logout');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'same-origin');
});
