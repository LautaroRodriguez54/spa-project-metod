import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import { errorHandler } from '../middlewares/error-handler.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import { createTurnosRouter } from '../modules/turnos/turno.routes.js';
import type { TurnoRepository } from '../modules/turnos/turno.repository.js';
import type { UsuarioResponse } from '../modules/usuarios/usuario.types.js';

test('rutas de turnos validan sesión, rol y datos antes de llamar al repositorio', async () => {
  const usuario: UsuarioResponse = { id: 1, nombre: 'A', apellido: 'B', email: 'a@example.test', rol: 'CLIENTE', activo: true };
  const auth = { authenticate: async () => usuario } as unknown as AuthService;
  let llamadas = 0;
  const repo = {
    listar: async () => [],
    crear: async (_user: UsuarioResponse, servicioId: number, inicio: Date) => { llamadas++; return { servicioId, inicio }; },
    actuar: async () => { llamadas++; return {}; },
    habilitar: async () => { llamadas++; },
  } as unknown as TurnoRepository;
  const app = express();
  app.use(express.json());
  app.use('/api/turnos', createTurnosRouter(repo, auth));
  app.use(errorHandler);
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/turnos`;
  try {
    assert.equal((await fetch(base)).status, 401);
    const headers = { cookie: 'session=prueba', 'content-type': 'application/json' };
    assert.equal((await fetch(`${base}/1/asignar`, { method: 'POST', headers, body: JSON.stringify({ trabajadorId: 3 }) })).status, 403);
    assert.equal((await fetch(`${base}/habilitaciones`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/1/trabajadores-disponibles`, { headers })).status, 403);
    assert.equal((await fetch(base, { method: 'POST', headers, body: JSON.stringify({ servicioId: 1, fechaHoraInicio: '2027-01-01' }) })).status, 400);
    assert.equal((await fetch(base, { method: 'POST', headers, body: JSON.stringify({ servicioId: 1, fechaHoraInicio: '2027-01-01T12:00:00Z', clienteId: 5 }) })).status, 400);
    assert.equal(llamadas, 0);
    assert.equal((await fetch(base, { method: 'POST', headers, body: JSON.stringify({ servicioId: 1, fechaHoraInicio: '2027-01-01T12:00:00Z' }) })).status, 201);
    assert.equal(llamadas, 1);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('acciones de turnos aplican la matriz de roles antes de consultar datos', async () => {
  const usuarios: Record<string, UsuarioResponse> = {
    cliente: { id: 1, nombre: 'A', apellido: 'B', email: 'a@example.test', rol: 'CLIENTE', activo: true },
    trabajador: { id: 2, nombre: 'C', apellido: 'D', email: 'c@example.test', rol: 'TRABAJADOR', activo: true },
    admin: { id: 3, nombre: 'E', apellido: 'F', email: 'e@example.test', rol: 'ADMIN', activo: true },
  };
  const auth = { authenticate: async (token: string) => usuarios[token]! } as unknown as AuthService;
  let llamadas = 0;
  const repo = { actuar: async () => { llamadas++; return {}; }, trabajadoresDisponibles: async () => [2] } as unknown as TurnoRepository;
  const app = express(); app.use(express.json()); app.use('/api/turnos', createTurnosRouter(repo, auth)); app.use(errorHandler);
  const server = createServer(app); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/turnos/1`;
  try {
    const matriz = [
      ['confirmar', 'cliente', 403], ['confirmar', 'admin', 403], ['confirmar', 'trabajador', 200],
      ['rechazar', 'cliente', 403], ['rechazar', 'admin', 403], ['rechazar', 'trabajador', 200],
      ['cancelar', 'trabajador', 403], ['cancelar', 'cliente', 200], ['cancelar', 'admin', 200],
      ['completar', 'cliente', 403], ['completar', 'trabajador', 200], ['completar', 'admin', 200],
    ] as const;
    for (const [accion, rol, esperado] of matriz) {
      const previo = llamadas;
      const response = await fetch(`${base}/${accion}`, { method: 'POST', headers: { cookie: `session=${rol}`, 'content-type': 'application/json' }, body: '{}' });
      assert.equal(response.status, esperado, `${rol}: ${accion}`);
      assert.equal(llamadas - previo, esperado === 200 ? 1 : 0, `${rol}: ${accion} no debe acceder al repositorio si se deniega`);
    }
    assert.equal((await fetch(`${base}/cancelar`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${base}/trabajadores-disponibles`, { headers: { cookie: 'session=cliente' } })).status, 403);
    const disponibles = await fetch(`${base}/trabajadores-disponibles`, { headers: { cookie: 'session=admin' } });
    assert.equal(disponibles.status, 200);
    assert.deepEqual(await disponibles.json(), [2]);
  } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
