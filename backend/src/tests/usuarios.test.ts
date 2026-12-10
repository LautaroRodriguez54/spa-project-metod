import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { hashSessionToken } from '../modules/auth/auth.crypto.js';
import { MemorySessionRepository } from '../modules/auth/auth.repository.js';
import { AuthService } from '../modules/auth/auth.service.js';
import type { SesionRecord } from '../modules/auth/auth.types.js';
import type { UsuarioRepository } from '../modules/usuarios/usuario.repository.js';
import { UsuarioService } from '../modules/usuarios/usuario.service.js';
import type { UsuarioRecord, Rol } from '../modules/usuarios/usuario.types.js';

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

  async findByRole(rol: Rol): Promise<UsuarioRecord[]> {
    return this.records.filter((usuario) => usuario.rol === rol && usuario.activo);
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

  async update(
    id: number,
    data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>,
  ): Promise<void> {
    const index = this.records.findIndex((item) => item.id === id);
    if (index >= 0) this.records[index] = { ...this.records[index]!, ...data };
  }
}

function appWith(
  records: UsuarioRecord[],
  sessions: SesionRecord[] = [],
): Express {
  const userRepository = new MemoryUsuarioRepository(records);
  const sessionRepository = new MemorySessionRepository(sessions);
  const authService = new AuthService(userRepository, sessionRepository);

  return createApp({
    usuarioRepository: userRepository,
    sessionRepository,
    authService,
    usuarioService: new UsuarioService(userRepository),
  });
}

async function request(
  app: Express,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address !== null && typeof address !== 'string');

  try {
    return await fetch(`http://127.0.0.1:${address.port}${path}`, init);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

const existing: UsuarioRecord = {
  id: 1,
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@example.com',
  passwordHash: 'scrypt$test',
  rol: 'CLIENTE',
  activo: true,
};

function sesionPara(usuarioId: number, token: string, vencida = false): SesionRecord {
  return { id: usuarioId, usuarioId, tokenHash: hashSessionToken(token), createdAt: new Date(), expiresAt: new Date(Date.now() + (vencida ? -1000 : 3600000)) };
}

test('obtiene su propio usuario sin exponer passwordHash', async () => {
  const response = await request(appWith([existing], [sesionPara(1, 'cliente')]), '/api/usuarios/1', { headers: { cookie: 'session=cliente' } });

  assert.equal(response.status, 200);

  const body = await response.json() as Record<string, unknown>;

  assert.equal(body['email'], 'ana@example.com');
  assert.equal('passwordHash' in body, false);
});

test('consulta por ID exige sesión y deniega perfiles ajenos para cliente y trabajador', async () => {
  const trabajador: UsuarioRecord = { ...existing, id: 2, email: 'trabajador@example.test', rol: 'TRABAJADOR' };
  const app = appWith([existing, trabajador], [sesionPara(1, 'cliente'), sesionPara(2, 'trabajador')]);
  assert.equal((await request(app, '/api/usuarios/1')).status, 401);
  assert.equal((await request(app, '/api/usuarios/1', { headers: { cookie: 'session=invalida' } })).status, 401);
  assert.equal((await request(appWith([existing], [sesionPara(1, 'vencida', true)]), '/api/usuarios/1', { headers: { cookie: 'session=vencida' } })).status, 401);
  assert.equal((await request(app, '/api/usuarios/2', { headers: { cookie: 'session=cliente' } })).status, 403);
  assert.equal((await request(app, '/api/usuarios/1', { headers: { cookie: 'session=trabajador' } })).status, 403);
  assert.equal((await request(app, '/api/usuarios/2', { headers: { cookie: 'session=trabajador' } })).status, 200);
});

test('administrador consulta otros perfiles, no recibe hash y obtiene 404 para ID inexistente', async () => {
  const admin: UsuarioRecord = { ...existing, id: 2, email: 'admin@example.test', rol: 'ADMIN' };
  const app = appWith([existing, admin], [sesionPara(2, 'admin')]);
  const headers = { cookie: 'session=admin' };
  const response = await request(app, '/api/usuarios/1', { headers });
  assert.equal(response.status, 200);
  assert.equal('passwordHash' in (await response.json() as object), false);
  assert.equal((await request(app, '/api/usuarios/9', { headers })).status, 404);
});

test('crea un usuario activo y no expone su hash', async () => {
  const response = await request(appWith([]), '/api/usuarios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Luis',
      apellido: 'Gómez',
      email: 'luis@example.com',
      password: 'secreto123',
      rol: 'CLIENTE',
    }),
  });

  assert.equal(response.status, 201);

  const body = await response.json() as Record<string, unknown>;

  assert.equal(body['activo'], true);
  assert.equal('passwordHash' in body, false);
});

test('rechaza crear un TRABAJADOR sin autenticación ADMIN', async () => {
  const response = await request(appWith([]), '/api/usuarios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Luis',
      apellido: 'Gómez',
      email: 'luis@example.com',
      password: 'secreto123',
      rol: 'TRABAJADOR',
    }),
  });

  assert.equal(response.status, 403);
});

test('permite a un ADMIN crear un TRABAJADOR', async () => {
  const admin: UsuarioRecord = {
    id: 2,
    nombre: 'Admin',
    apellido: 'Sistema',
    email: 'admin-create@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const adminToken = 'admin-create-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(adminToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([admin], [session]);

  const response = await request(app, '/api/usuarios', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `session=${adminToken}`,
    },
    body: JSON.stringify({
      nombre: 'Luis',
      apellido: 'Gómez',
      email: 'luis@example.com',
      password: 'secreto123',
      rol: 'TRABAJADOR',
    }),
  });

  assert.equal(response.status, 201);

  const body = await response.json() as Record<string, unknown>;

  assert.equal(body['rol'], 'TRABAJADOR');
  assert.equal(body['activo'], true);
  assert.equal('passwordHash' in body, false);
});

test('permite a un ADMIN obtener trabajadores activos', async () => {
  const admin: UsuarioRecord = {
    id: 2,
    nombre: 'Admin',
    apellido: 'Sistema',
    email: 'admin-workers@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const trabajador: UsuarioRecord = {
    id: 3,
    nombre: 'Luis',
    apellido: 'Gómez',
    email: 'luis@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'TRABAJADOR',
    activo: true,
  };

  const trabajadorInactivo: UsuarioRecord = {
    id: 4,
    nombre: 'Pedro',
    apellido: 'López',
    email: 'pedro@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'TRABAJADOR',
    activo: false,
  };

  const cliente: UsuarioRecord = {
    id: 5,
    nombre: 'Ana',
    apellido: 'Pérez',
    email: 'ana-workers@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const adminToken = 'admin-workers-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(adminToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith(
    [admin, trabajador, trabajadorInactivo, cliente],
    [session],
  );

  const response = await request(
    app,
    '/api/usuarios?rol=TRABAJADOR',
    {
      headers: {
        cookie: `session=${adminToken}`,
      },
    },
  );

  assert.equal(response.status, 200);

  const body = await response.json() as Array<Record<string, unknown>>;

  assert.equal(body.length, 1);
  assert.equal(body[0]?.['id'], 3);
  assert.equal(body[0]?.['rol'], 'TRABAJADOR');
  assert.equal(body[0]?.['activo'], true);
  assert.equal('passwordHash' in body[0]!, false);
});

test('rechaza obtener trabajadores sin autenticación', async () => {
  const response = await request(
    appWith([]),
    '/api/usuarios?rol=TRABAJADOR',
  );

  assert.equal(response.status, 401);
});

test('rechaza obtener trabajadores si el autenticado no es ADMIN', async () => {
  const cliente: UsuarioRecord = {
    id: 2,
    nombre: 'Cliente',
    apellido: 'Prueba',
    email: 'cliente-workers@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const clienteToken = 'cliente-workers-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(clienteToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([cliente], [session]);

  const response = await request(
    app,
    '/api/usuarios?rol=TRABAJADOR',
    {
      headers: {
        cookie: `session=${clienteToken}`,
      },
    },
  );

  assert.equal(response.status, 403);
});

test('rechaza emails duplicados', async () => {
  const response = await request(appWith([existing]), '/api/usuarios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Otra',
      apellido: 'Persona',
      email: 'ANA@example.com',
      password: 'secreto123',
      rol: 'CLIENTE',
    }),
  });

  assert.equal(response.status, 409);
});

test('actualiza campos permitidos y rechaza passwordHash', async () => {
  const admin: UsuarioRecord = {
    id: 2,
    nombre: 'Admin',
    apellido: 'Sistema',
    email: 'admin@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const adminToken = 'admin-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(adminToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([existing, admin], [session]);

  const updated = await request(app, '/api/usuarios/1', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      cookie: `session=${adminToken}`,
    },
    body: JSON.stringify({
      nombre: 'Ana María',
      rol: 'ADMIN',
    }),
  });

  assert.equal(updated.status, 200);
  assert.equal((await updated.json() as { rol: string }).rol, 'ADMIN');

  const rejected = await request(app, '/api/usuarios/1', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      cookie: `session=${adminToken}`,
    },
    body: JSON.stringify({
      passwordHash: 'nuevo',
    }),
  });

  assert.equal(rejected.status, 400);
});

test('rechaza actualizar un usuario sin autenticación', async () => {
  const response = await request(appWith([existing]), '/api/usuarios/1', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      nombre: 'Nuevo nombre',
    }),
  });

  assert.equal(response.status, 401);
});

test('rechaza actualizar un usuario si el autenticado no es ADMIN', async () => {
  const cliente: UsuarioRecord = {
    id: 2,
    nombre: 'Cliente',
    apellido: 'Prueba',
    email: 'cliente@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const clienteToken = 'cliente-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(clienteToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([existing, cliente], [session]);

  const response = await request(app, '/api/usuarios/1', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      cookie: `session=${clienteToken}`,
    },
    body: JSON.stringify({
      nombre: 'Nuevo nombre',
    }),
  });

  assert.equal(response.status, 403);
});

test('devuelve 404 para usuario inexistente y hace baja lógica', async () => {
  const admin: UsuarioRecord = {
    id: 2,
    nombre: 'Admin',
    apellido: 'Sistema',
    email: 'admin-delete@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const adminToken = 'admin-delete-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(adminToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([existing, admin], [session]);

  const response = await request(app, '/api/usuarios/1', {
    method: 'DELETE',
    headers: {
      cookie: `session=${adminToken}`,
    },
  });

  assert.equal(response.status, 204);

  assert.equal((await request(app, '/api/usuarios/9', { headers: { cookie: `session=${adminToken}` } })).status, 404);
  const userAfterDelete = await request(app, '/api/usuarios/1', { headers: { cookie: `session=${adminToken}` } });

  assert.equal(userAfterDelete.status, 200);
});

test('rechaza eliminar un usuario sin autenticación', async () => {
  const response = await request(appWith([existing]), '/api/usuarios/1', {
    method: 'DELETE',
  });

  assert.equal(response.status, 401);
});

test('rechaza eliminar un usuario si el autenticado no es ADMIN', async () => {
  const cliente: UsuarioRecord = {
    id: 2,
    nombre: 'Cliente',
    apellido: 'Prueba',
    email: 'cliente-delete@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const clienteToken = 'cliente-delete-test-token';

  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash: hashSessionToken(clienteToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const app = appWith([existing, cliente], [session]);

  const response = await request(app, '/api/usuarios/1', {
    method: 'DELETE',
    headers: {
      cookie: `session=${clienteToken}`,
    },
  });

  assert.equal(response.status, 403);
});

function clone(usuario: UsuarioRecord): UsuarioRecord {
  return { ...usuario };
}
