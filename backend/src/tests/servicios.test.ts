import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { hashSessionToken } from '../modules/auth/auth.crypto.js';
import { MemorySessionRepository } from '../modules/auth/auth.repository.js';
import { AuthService } from '../modules/auth/auth.service.js';
import type { ServicioRepository } from '../modules/servicios/servicio.repository.js';
import { ServicioService } from '../modules/servicios/servicio.service.js';
import type { ServicioRecord } from '../modules/servicios/servicio.types.js';
import type { UsuarioRepository } from '../modules/usuarios/usuario.repository.js';
import type { Rol, UsuarioRecord } from '../modules/usuarios/usuario.types.js';

class MemoryServicioRepository implements ServicioRepository {
  private nextId = 3;
  private readonly records: ServicioRecord[];

  constructor(records: ServicioRecord[]) {
    this.records = records.map(clone);
  }

  async listActive(): Promise<ServicioRecord[]> {
    return this.records
      .filter((servicio) => servicio.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id - b.id)
      .map(clone);
  }

  async findById(id: number): Promise<ServicioRecord | null> {
    const servicio = this.records.find((item) => item.id === id);
    return servicio === undefined ? null : clone(servicio);
  }

  async create(data: Omit<ServicioRecord, 'id' | 'activo'>): Promise<ServicioRecord> {
    const servicio: ServicioRecord = { id: this.nextId++, activo: true, ...data };
    this.records.push(servicio);
    return clone(servicio);
  }

  async update(id: number, data: Partial<Omit<ServicioRecord, 'id'>>): Promise<void> {
    const index = this.records.findIndex((item) => item.id === id);
    if (index >= 0) this.records[index] = { ...this.records[index]!, ...data };
  }
}

class TestUsuarioRepository implements UsuarioRepository {
  constructor(private readonly records: UsuarioRecord[]) {}

  async findById(id: number): Promise<UsuarioRecord | null> {
    const user = this.records.find((u) => u.id === id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<UsuarioRecord | null> {
    const user = this.records.find((u) => u.email === email);
    return user ? { ...user } : null;
  }

  async create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord> {
    const user: UsuarioRecord = { id: 99, activo: true, ...data };
    this.records.push(user);
    return { ...user };
  }

  async update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void> {
    const index = this.records.findIndex((u) => u.id === id);
    if (index >= 0) this.records[index] = { ...this.records[index]!, ...data };
  }

  async findByRole(rol: Rol): Promise<UsuarioRecord[]> {
    return this.records.filter((usuario) => usuario.rol === rol && usuario.activo);
  }
}

const adminUser: UsuarioRecord = {
  id: 1,
  nombre: 'Admin',
  apellido: 'Servicios',
  email: 'admin.servicios@example.com',
  passwordHash: 'scrypt$dummy',
  rol: 'ADMIN',
  activo: true,
};

const clienteUser: UsuarioRecord = {
  id: 2,
  nombre: 'Cliente',
  apellido: 'Servicios',
  email: 'cliente.servicios@example.com',
  passwordHash: 'scrypt$dummy',
  rol: 'CLIENTE',
  activo: true,
};

const ADMIN_TOKEN = 'admin-token-servicios-123';
const CLIENTE_TOKEN = 'cliente-token-servicios-456';

const adminHeaders = {
  'content-type': 'application/json',
  cookie: `session=${ADMIN_TOKEN}`,
};

const clienteHeaders = {
  'content-type': 'application/json',
  cookie: `session=${CLIENTE_TOKEN}`,
};

function appWith(records: ServicioRecord[]): Express {
  const userRepo = new TestUsuarioRepository([adminUser, clienteUser]);
  const sessionRepo = new MemorySessionRepository([
    {
      id: 1,
      usuarioId: adminUser.id,
      tokenHash: hashSessionToken(ADMIN_TOKEN),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      createdAt: new Date(),
    },
    {
      id: 2,
      usuarioId: clienteUser.id,
      tokenHash: hashSessionToken(CLIENTE_TOKEN),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      createdAt: new Date(),
    },
  ]);
  const authService = new AuthService(userRepo, sessionRepo);
  const servicioService = new ServicioService(new MemoryServicioRepository(records));

  return createApp({
    servicioService,
    usuarioRepository: userRepo,
    sessionRepository: sessionRepo,
    authService,
  });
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
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

const active: ServicioRecord = {
  id: 1,
  nombre: 'Masaje',
  descripcion: 'Relajante',
  duracionMinutos: 60,
  precio: '15000.50',
  activo: true,
};
const inactive: ServicioRecord = {
  id: 2,
  nombre: 'Servicio archivado',
  descripcion: null,
  duracionMinutos: 30,
  precio: '5000',
  activo: false,
};

// ----------------------------------------------------
// GET ENDPOINTS (PÚBLICOS - CONTRATO INTACTO)
// ----------------------------------------------------

test('lista sólo los servicios activos de forma pública', async () => {
  const response = await request(appWith([active, inactive]), '/api/servicios');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [
    { id: 1, nombre: 'Masaje', descripcion: 'Relajante', duracion: 60, precio: '15000.50', activo: true },
  ]);
});

test('obtiene un servicio existente de forma pública', async () => {
  const response = await request(appWith([active]), '/api/servicios/1');
  assert.equal(response.status, 200);
  assert.equal(((await response.json()) as { nombre: string }).nombre, 'Masaje');
});

test('informa 404 al pedir un servicio inexistente de forma pública', async () => {
  assert.equal((await request(appWith([]), '/api/servicios/99')).status, 404);
});

// ----------------------------------------------------
// MUTATOR ENDPOINTS (PROTEGIDOS POR RBAC - ADMIN)
// ----------------------------------------------------

test('crea un servicio válido cuando el usuario es ADMIN y lo deja activo', async () => {
  const response = await request(appWith([]), '/api/servicios', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ nombre: 'Yoga', descripcion: 'Individual', duracion: 45, precio: '12000.75' }),
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    id: 3,
    nombre: 'Yoga',
    descripcion: 'Individual',
    duracion: 45,
    precio: '12000.75',
    activo: true,
  });
});

test('rechaza creación de servicio sin autenticación (401)', async () => {
  const response = await request(appWith([]), '/api/servicios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nombre: 'Yoga', duracion: 45, precio: '12000.75' }),
  });
  assert.equal(response.status, 401);
});

test('rechaza creación de servicio con rol no administrativo (403)', async () => {
  const response = await request(appWith([]), '/api/servicios', {
    method: 'POST',
    headers: clienteHeaders,
    body: JSON.stringify({ nombre: 'Yoga', duracion: 45, precio: '12000.75' }),
  });
  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'No tienes permisos suficientes.');
});

test('rechaza una creación inválida con ADMIN', async () => {
  const response = await request(appWith([]), '/api/servicios', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ nombre: '', duracion: 30, precio: 100 }),
  });
  assert.equal(response.status, 400);
});

test('actualiza únicamente los campos enviados con rol ADMIN', async () => {
  const response = await request(appWith([active]), '/api/servicios/1', {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ duracion: 90, precio: '20000.00' }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    id: 1,
    nombre: 'Masaje',
    descripcion: 'Relajante',
    duracion: 90,
    precio: '20000.00',
    activo: true,
  });
});

test('rechaza actualización de servicio sin autenticación (401)', async () => {
  const response = await request(appWith([active]), '/api/servicios/1', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ duracion: 90 }),
  });
  assert.equal(response.status, 401);
});

test('rechaza actualización de servicio con rol no administrativo (403)', async () => {
  const response = await request(appWith([active]), '/api/servicios/1', {
    method: 'PATCH',
    headers: clienteHeaders,
    body: JSON.stringify({ duracion: 90 }),
  });
  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'No tienes permisos suficientes.');
});

test('hace baja lógica con rol ADMIN y no lista el servicio desactivado', async () => {
  const app = appWith([active]);
  assert.equal(
    (await request(app, '/api/servicios/1', { method: 'DELETE', headers: adminHeaders })).status,
    204,
  );
  assert.deepEqual(await (await request(app, '/api/servicios')).json(), []);
});

test('rechaza baja lógica de servicio sin autenticación (401)', async () => {
  const app = appWith([active]);
  const response = await request(app, '/api/servicios/1', { method: 'DELETE' });
  assert.equal(response.status, 401);
});

test('rechaza baja lógica de servicio con rol no administrativo (403)', async () => {
  const app = appWith([active]);
  const response = await request(app, '/api/servicios/1', { method: 'DELETE', headers: clienteHeaders });
  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'No tienes permisos suficientes.');
});

function clone(servicio: ServicioRecord): ServicioRecord {
  return { ...servicio };
}
