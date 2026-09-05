import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import type { Express } from 'express';
import { createApp } from '../app.js';
import type { UsuarioRepository } from '../modules/usuarios/usuario.repository.js';
import { UsuarioService } from '../modules/usuarios/usuario.service.js';
import type { UsuarioRecord } from '../modules/usuarios/usuario.types.js';

class MemoryUsuarioRepository implements UsuarioRepository {
  private nextId = 3;
  private readonly records: UsuarioRecord[];

  constructor(records: UsuarioRecord[]) {
    this.records = records.map(clone);
  }

  async findById(id: number): Promise<UsuarioRecord | null> {
    const usuario = this.records.find((item) => item.id === id);
    return usuario === undefined ? null : clone(usuario);
  }

  async findByEmail(email: string): Promise<UsuarioRecord | null> {
    const usuario = this.records.find((item) => item.email === email);
    return usuario === undefined ? null : clone(usuario);
  }

  async create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord> {
    const usuario: UsuarioRecord = { id: this.nextId++, activo: true, ...data };
    this.records.push(usuario);
    return clone(usuario);
  }

  async update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void> {
    const index = this.records.findIndex((item) => item.id === id);
    if (index >= 0) this.records[index] = { ...this.records[index]!, ...data };
  }
}

function appWith(records: UsuarioRecord[]): Express {
  return createApp({ usuarioService: new UsuarioService(new MemoryUsuarioRepository(records)) });
}

async function request(app: Express, path: string, init?: RequestInit): Promise<Response> {
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address !== null && typeof address !== 'string');
  try {
    return await fetch(`http://127.0.0.1:${address.port}${path}`, init);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

const existing: UsuarioRecord = { id: 1, nombre: 'Ana', apellido: 'Pérez', email: 'ana@example.com', passwordHash: 'scrypt$test', rol: 'CLIENTE', activo: true };

test('obtiene un usuario sin exponer passwordHash', async () => {
  const response = await request(appWith([existing]), '/api/usuarios/1');
  assert.equal(response.status, 200);
  const body = await response.json() as Record<string, unknown>;
  assert.equal(body['email'], 'ana@example.com');
  assert.equal('passwordHash' in body, false);
});

test('crea un usuario activo y no expone su hash', async () => {
  const response = await request(appWith([]), '/api/usuarios', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nombre: 'Luis', apellido: 'Gómez', email: 'luis@example.com', password: 'secreto123', rol: 'TRABAJADOR' }),
  });
  assert.equal(response.status, 201);
  const body = await response.json() as Record<string, unknown>;
  assert.equal(body['activo'], true);
  assert.equal('passwordHash' in body, false);
});

test('rechaza emails duplicados', async () => {
  const response = await request(appWith([existing]), '/api/usuarios', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nombre: 'Otra', apellido: 'Persona', email: 'ANA@example.com', password: 'secreto123', rol: 'CLIENTE' }),
  });
  assert.equal(response.status, 409);
});

test('actualiza campos permitidos y rechaza passwordHash', async () => {
  const app = appWith([existing]);
  const updated = await request(app, '/api/usuarios/1', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Ana María', rol: 'ADMIN' }) });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json() as { rol: string }).rol, 'ADMIN');
  const rejected = await request(app, '/api/usuarios/1', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passwordHash: 'nuevo' }) });
  assert.equal(rejected.status, 400);
});

test('devuelve 404 para usuario inexistente y hace baja lógica', async () => {
  assert.equal((await request(appWith([]), '/api/usuarios/9')).status, 404);
  const app = appWith([existing]);
  assert.equal((await request(app, '/api/usuarios/1', { method: 'DELETE' })).status, 204);
  assert.equal((await request(app, '/api/usuarios/1')).status, 200);
});

function clone(usuario: UsuarioRecord): UsuarioRecord {
  return { ...usuario };
}
