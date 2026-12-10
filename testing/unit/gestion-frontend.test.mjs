import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestionApi } from '../../frontend/src/services/gestion.ts';
import { ApiError } from '../../frontend/src/services/auth.ts';

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

test('lista los turnos con la sesión y valida la respuesta', async () => {
  const api = createGestionApi(async (url, opts) => { assert.equal(url, '/api/turnos'); assert.equal(opts.credentials, 'same-origin'); return json([{ id: 1, estado: 'ASIGNADO' }]); });
  assert.equal((await api.turnos())[0].estado, 'ASIGNADO');
  await assert.rejects(createGestionApi(async () => json({})).turnos(), /respuesta del servidor/);
});

test('asigna el profesional y comunica conflictos del servidor', async () => {
  const api = createGestionApi(async (url, opts) => { assert.equal(url, '/api/turnos/9/asignar'); assert.equal(opts.method, 'POST'); assert.deepEqual(JSON.parse(opts.body), { trabajadorId: 3 }); return json({ error: { message: 'Sin capacidad' } }, 409); });
  await assert.rejects(api.actuar(9, 'asignar', { trabajadorId: 3 }), (e) => e instanceof ApiError && e.status === 409 && e.message === 'Sin capacidad');
});

test('habilita servicios y acepta respuestas sin contenido', async () => {
  const api = createGestionApi(async (url, opts) => { assert.equal(url, '/api/turnos/trabajadores/3/servicios/5'); assert.equal(opts.method, 'PUT'); return new Response(null, { status: 204 }); });
  assert.equal(await api.habilitar(3, 5), null);
});

test('quita habilitaciones usando DELETE', async () => {
  const api = createGestionApi(async (url, opts) => { assert.equal(url, '/api/turnos/trabajadores/3/servicios/5'); assert.equal(opts.method, 'DELETE'); return new Response(null, { status: 204 }); });
  await api.deshabilitar(3, 5);
});

test('guarda servicios y usuarios con los datos esperados', async () => {
  const calls = [];
  const api = createGestionApi(async (url, opts) => { calls.push([url, opts.method, JSON.parse(opts.body)]); return json({ id: 1 }); });
  await api.crearServicio({ nombre: 'Masaje', descripcion: '', duracion: 60, precio: '1000' });
  await api.editarUsuario(2, { nombre: 'Ana', apellido: 'Paz', email: 'ana@example.test' });
  assert.equal(calls[0][0], '/api/servicios'); assert.equal(calls[0][2].duracion, 60);
  assert.equal(calls[1][0], '/api/usuarios/2'); assert.equal(calls[1][1], 'PATCH');
});
