import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import express from 'express';
import { errorHandler } from '../middlewares/error-handler.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import { createOpinionesRouter, type OpinionRepository } from '../modules/opiniones/opinion.routes.js';
import type { UsuarioResponse } from '../modules/usuarios/usuario.types.js';

test('opiniones: lectura pública, validación y permisos por rol', async () => {
  const users: Record<string, UsuarioResponse> = {
    cliente: { id: 1, nombre: 'A', apellido: 'B', email: 'a@example.test', rol: 'CLIENTE', activo: true },
    admin: { id: 2, nombre: 'C', apellido: 'D', email: 'b@example.test', rol: 'ADMIN', activo: true },
    trabajador: { id: 3, nombre: 'E', apellido: 'F', email: 'c@example.test', rol: 'TRABAJADOR', activo: true },
  };
  const auth = { authenticate: async (token: string) => users[token]! } as unknown as AuthService;
  const calls: unknown[] = [];
  const repo: OpinionRepository = { listar: async (modo, id) => { calls.push([modo, id]); return []; }, crear: async (...args) => { calls.push(args); return { id: 1 }; }, visibilidad: async (...args) => { calls.push(args); } };
  const app = express(); app.use(express.json()); app.use('/api/opiniones', createOpinionesRouter(repo, auth)); app.use(errorHandler);
  const server = createServer(app); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); assert.ok(address && typeof address !== 'string'); const base = `http://127.0.0.1:${address.port}/api/opiniones`;
  const headers = (rol: string) => ({ cookie: `session=${rol}`, 'content-type': 'application/json' });
  try {
    assert.equal((await fetch(base)).status, 200);
    assert.equal((await fetch(`${base}/mias`)).status, 401);
    assert.equal((await fetch(`${base}/administracion`, { headers: headers('cliente') })).status, 403);
    assert.equal((await fetch(`${base}/mias`, { headers: headers('trabajador') })).status, 403);
    assert.equal((await fetch(`${base}/administracion/resumen`, { method: 'POST', headers: headers('cliente'), body: '{"fuente":"spa"}' })).status, 403);
    assert.equal((await fetch(`${base}/administracion/resumen`, { method: 'POST', headers: headers('admin'), body: '{"fuente":"invalida"}' })).status, 400);
    assert.equal((await fetch(`${base}/mias`, { headers: headers('cliente') })).status, 200);
    assert.equal((await fetch(`${base}/administracion`, { headers: headers('admin') })).status, 200);
    assert.equal((await fetch(base, { method: 'POST', headers: headers('trabajador'), body: '{}' })).status, 403);
    assert.equal((await fetch(base, { method: 'POST', headers: headers('cliente'), body: JSON.stringify({ turnoId: 1, puntuacion: 6, comentario: 'Muy bien' }) })).status, 400);
    assert.equal((await fetch(base, { method: 'POST', headers: headers('cliente'), body: JSON.stringify({ turnoId: 1, puntuacion: 5, comentario: ' Bien ' }) })).status, 400);
    assert.equal((await fetch(base, { method: 'POST', headers: headers('cliente'), body: JSON.stringify({ turnoId: 7, puntuacion: 5, comentario: ' Excelente ' }) })).status, 201);
    assert.deepEqual(calls.at(-1), [1, 7, 5, 'Excelente']);
    assert.equal((await fetch(`${base}/1/visibilidad`, { method: 'PATCH', headers: headers('cliente'), body: '{"visible":false}' })).status, 403);
    assert.equal((await fetch(`${base}/1/visibilidad`, { method: 'PATCH', headers: headers('admin'), body: '{"visible":"false"}' })).status, 400);
    assert.equal((await fetch(`${base}/1/visibilidad`, { method: 'PATCH', headers: headers('admin'), body: '{"visible":false}' })).status, 204);
  } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test('resumen de opiniones usa ejemplos si no hay datos y procesa todos los grupos', async (t) => {
  const { resumenOpiniones } = await import('../modules/opiniones/resumen-ia.js');
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    calls.push(String(init?.body));
    return new Response(JSON.stringify({ response: 'Resumen de prueba', done_reason: 'stop' }), { status: 200 });
  });
  const demo = await resumenOpiniones('spa', []);
  assert.equal(demo.cantidad, 3);
  assert.equal(demo.ejemplos, true);
  assert.equal(demo.originales.length, 3);
  const reales = await resumenOpiniones('spa', Array.from({ length: 23 }, (_, i) => ({ id: i + 1, comentario: `Opinión ${i + 1}` })));
  assert.equal(reales.cantidad, 23);
  assert.equal(reales.ejemplos, false);
  assert.equal(reales.originales.length, 23);
  assert.equal(calls.length, 5); // Una para ejemplos y cuatro para los tres grupos y su combinación.
  assert.match(calls[3]!, /Opinión 23/);
});

