import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { hashPassword, hashSessionToken } from '../modules/auth/auth.crypto.js';
import { MemorySessionRepository } from '../modules/auth/auth.repository.js';
import { AuthService } from '../modules/auth/auth.service.js';
import type { SesionRecord } from '../modules/auth/auth.types.js';
import type { UsuarioRepository } from '../modules/usuarios/usuario.repository.js';
import { UsuarioService } from '../modules/usuarios/usuario.service.js';
import type { Rol, UsuarioRecord } from '../modules/usuarios/usuario.types.js';
import { createRequireAuth, requireRole } from '../middlewares/auth.middleware.js';

class TestUsuarioRepository implements UsuarioRepository {
  private nextId = 10;
  private records: UsuarioRecord[];

  constructor(records: UsuarioRecord[]) {
    this.records = records.map((r) => ({ ...r }));
  }

  async findById(id: number): Promise<UsuarioRecord | null> {
    const user = this.records.find((u) => u.id === id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<UsuarioRecord | null> {
    const user = this.records.find((u) => u.email.toLowerCase() === email.toLowerCase());
    return user ? { ...user } : null;
  }

  async create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord> {
    const user: UsuarioRecord = { id: this.nextId++, activo: true, ...data };
    this.records.push(user);
    return { ...user };
  }

  async update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void> {
    const index = this.records.findIndex((u) => u.id === id);
    if (index >= 0) {
      this.records[index] = { ...this.records[index]!, ...data };
    }
  }

  async findByRole(rol: Rol): Promise<UsuarioRecord[]> {
    return this.records.filter((usuario) => usuario.rol === rol && usuario.activo);
  }
}

function createTestApp(
  users: UsuarioRecord[] = [],
  sessions: SesionRecord[] = [],
  extraSetup?: (app: Express, authService: AuthService) => void,
): { app: Express; sessionRepo: MemorySessionRepository; userRepo: TestUsuarioRepository } {
  const userRepo = new TestUsuarioRepository(users);
  const sessionRepo = new MemorySessionRepository(sessions);
  const authService = new AuthService(userRepo, sessionRepo);
  const usuarioService = new UsuarioService(userRepo);

  const app = createApp({
    usuarioRepository: userRepo,
    sessionRepository: sessionRepo,
    authService,
    usuarioService,
    extraRoutes: (expressApp) => {
      if (extraSetup) {
        extraSetup(expressApp, authService);
      }
    },
  });

  return { app, sessionRepo, userRepo };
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

function extractCookieHeader(response: Response): string {
  const setCookie = response.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/session=([^;]+)/);
  return match ? `session=${match[1]}` : '';
}

// ----------------------------------------------------
// LOGIN TESTS
// ----------------------------------------------------

test('login exitoso crea sesión, retorna cookie y datos públicos del usuario', async () => {
  const passwordHash = await hashPassword('password123');
  const user: UsuarioRecord = {
    id: 1,
    nombre: 'Valeria',
    apellido: 'López',
    email: 'valeria@example.com',
    passwordHash,
    rol: 'CLIENTE',
    activo: true,
  };

  const { app, sessionRepo } = createTestApp([user]);

  const response = await request(app, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'Valeria@example.com', password: 'password123' }),
  });

  assert.equal(response.status, 200);

  const body = (await response.json()) as Record<string, unknown>;
  assert.equal(body['email'], 'valeria@example.com');
  assert.equal(body['nombre'], 'Valeria');
  assert.equal('passwordHash' in body, false);
  assert.equal('token' in body, false);

  const setCookie = response.headers.get('set-cookie') ?? '';
  assert.ok(setCookie.includes('session='));
  assert.ok(setCookie.toLowerCase().includes('httponly'));
  assert.ok(setCookie.includes('Path=/'));
  assert.ok(setCookie.includes('SameSite=Lax'));

  // Verificar que la sesión se haya guardado en el repositorio con el hash correspondiente
  const tokenMatch = setCookie.match(/session=([^;]+)/);
  assert.ok(tokenMatch !== null);
  const token = tokenMatch[1]!;
  const tokenHash = hashSessionToken(token);
  const savedSession = await sessionRepo.findByTokenHash(tokenHash);
  assert.ok(savedSession !== null);
  assert.equal(savedSession.usuarioId, 1);
  assert.ok(savedSession.expiresAt.getTime() > Date.now());
});

test('login con contraseña incorrecta devuelve 401 genérico', async () => {
  const passwordHash = await hashPassword('passwordCorrecto');
  const user: UsuarioRecord = {
    id: 1,
    nombre: 'Valeria',
    apellido: 'López',
    email: 'valeria@example.com',
    passwordHash,
    rol: 'CLIENTE',
    activo: true,
  };

  const { app } = createTestApp([user]);

  const response = await request(app, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'valeria@example.com', password: 'passwordErroneo' }),
  });

  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'Credenciales inválidas.');
  assert.equal(response.headers.get('set-cookie'), null);
});

test('login con usuario inexistente devuelve 401 genérico', async () => {
  const { app } = createTestApp([]);

  const response = await request(app, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'noexiste@example.com', password: 'password123' }),
  });

  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'Credenciales inválidas.');
});

test('login con usuario inactivo devuelve 401 genérico', async () => {
  const passwordHash = await hashPassword('password123');
  const user: UsuarioRecord = {
    id: 1,
    nombre: 'Inactivo',
    apellido: 'Usuario',
    email: 'inactivo@example.com',
    passwordHash,
    rol: 'CLIENTE',
    activo: false,
  };

  const { app } = createTestApp([user]);

  const response = await request(app, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'inactivo@example.com', password: 'password123' }),
  });

  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'Credenciales inválidas.');
});

// ----------------------------------------------------
// SESSION (/api/auth/me) TESTS
// ----------------------------------------------------

test('GET /api/auth/me devuelve datos de usuario con sesión válida', async () => {
  const user: UsuarioRecord = {
    id: 2,
    nombre: 'Carlos',
    apellido: 'Gómez',
    email: 'carlos@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'TRABAJADOR',
    activo: true,
  };

  const token = 'token-secreto-valido-123';
  const tokenHash = hashSessionToken(token);
  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24), // mañana
    createdAt: new Date(),
  };

  const { app } = createTestApp([user], [session]);

  const response = await request(app, '/api/auth/me', {
    headers: { cookie: `session=${token}` },
  });

  assert.equal(response.status, 200);
  const body = (await response.json()) as Record<string, unknown>;
  assert.equal(body['email'], 'carlos@example.com');
  assert.equal(body['rol'], 'TRABAJADOR');
  assert.equal('passwordHash' in body, false);
});

test('GET /api/auth/me sin cookie devuelve 401', async () => {
  const { app } = createTestApp([]);
  const response = await request(app, '/api/auth/me');
  assert.equal(response.status, 401);
});

test('GET /api/auth/me con token inválido devuelve 401', async () => {
  const { app } = createTestApp([]);
  const response = await request(app, '/api/auth/me', {
    headers: { cookie: 'session=token_totalmente_invalido' },
  });
  assert.equal(response.status, 401);
});

test('GET /api/auth/me con sesión expirada devuelve 401 e invalida la sesión', async () => {
  const user: UsuarioRecord = {
    id: 2,
    nombre: 'Carlos',
    apellido: 'Gómez',
    email: 'carlos@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'TRABAJADOR',
    activo: true,
  };

  const token = 'token-expirado';
  const tokenHash = hashSessionToken(token);
  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash,
    expiresAt: new Date(Date.now() - 1000 * 60), // hace 1 minuto
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8),
  };

  const { app, sessionRepo } = createTestApp([user], [session]);

  const response = await request(app, '/api/auth/me', {
    headers: { cookie: `session=${token}` },
  });

  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'Sesión expirada.');

  // Comprobar que fue eliminada de la persistencia
  const found = await sessionRepo.findByTokenHash(tokenHash);
  assert.equal(found, null);
});

test('GET /api/auth/me con usuario inactivo devuelve 401', async () => {
  const user: UsuarioRecord = {
    id: 2,
    nombre: 'Carlos',
    apellido: 'Gómez',
    email: 'carlos@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'TRABAJADOR',
    activo: false,
  };

  const token = 'token-usuario-desactivado';
  const tokenHash = hashSessionToken(token);
  const session: SesionRecord = {
    id: 1,
    usuarioId: 2,
    tokenHash,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const { app } = createTestApp([user], [session]);

  const response = await request(app, '/api/auth/me', {
    headers: { cookie: `session=${token}` },
  });

  assert.equal(response.status, 401);
});

// ----------------------------------------------------
// LOGOUT TESTS
// ----------------------------------------------------

test('logout exitoso elimina la sesión y borra la cookie', async () => {
  const user: UsuarioRecord = {
    id: 3,
    nombre: 'Elena',
    apellido: 'Rivas',
    email: 'elena@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const token = 'token-para-logout';
  const tokenHash = hashSessionToken(token);
  const session: SesionRecord = {
    id: 1,
    usuarioId: 3,
    tokenHash,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const { app, sessionRepo } = createTestApp([user], [session]);

  const logoutResponse = await request(app, '/api/auth/logout', {
    method: 'POST',
    headers: { cookie: `session=${token}` },
  });

  assert.equal(logoutResponse.status, 200);
  const setCookie = logoutResponse.headers.get('set-cookie') ?? '';
  assert.ok(setCookie.includes('session=;'));

  // Verificar que la sesión ya no existe
  const found = await sessionRepo.findByTokenHash(tokenHash);
  assert.equal(found, null);

  // Verificar que /api/auth/me ya no permite el acceso con la cookie anterior
  const meResponse = await request(app, '/api/auth/me', {
    headers: { cookie: `session=${token}` },
  });
  assert.equal(meResponse.status, 401);
});

test('logout sin sesión previa es idempotente', async () => {
  const { app } = createTestApp([]);
  const response = await request(app, '/api/auth/logout', {
    method: 'POST',
  });
  assert.equal(response.status, 200);
});

// ----------------------------------------------------
// AUTHORIZATION TESTS
// ----------------------------------------------------

test('autorización por rol: rechaza sin sesión (401), sin rol suficiente (403) y permite con rol correcto', async () => {
  const admin: UsuarioRecord = {
    id: 1,
    nombre: 'Admin',
    apellido: 'Master',
    email: 'admin@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const cliente: UsuarioRecord = {
    id: 2,
    nombre: 'Cliente',
    apellido: 'Normal',
    email: 'cliente@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'CLIENTE',
    activo: true,
  };

  const adminToken = 'admin-token-123';
  const clienteToken = 'cliente-token-123';

  const sessions: SesionRecord[] = [
    {
      id: 1,
      usuarioId: 1,
      tokenHash: hashSessionToken(adminToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      createdAt: new Date(),
    },
    {
      id: 2,
      usuarioId: 2,
      tokenHash: hashSessionToken(clienteToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      createdAt: new Date(),
    },
  ];

  const { app } = createTestApp([admin, cliente], sessions, (expressApp, authService) => {
    // Agregamos un endpoint de test con requireAuth + requireRole('ADMIN')
    const requireAuth = createRequireAuth(authService);
    expressApp.get('/api/test-admin-only', requireAuth, requireRole('ADMIN'), (_req, res) => {
      res.json({ ok: true });
    });
  });

  // 1. Sin sesión -> 401
  const sinSesion = await request(app, '/api/test-admin-only');
  assert.equal(sinSesion.status, 401);

  // 2. Con rol insuficiente (CLIENTE intentando acceder a ADMIN) -> 403
  const conCliente = await request(app, '/api/test-admin-only', {
    headers: { cookie: `session=${clienteToken}` },
  });
  assert.equal(conCliente.status, 403);
  const body403 = (await conCliente.json()) as { error: { message: string } };
  assert.equal(body403.error.message, 'No tienes permisos suficientes.');

  // 3. Con rol autorizado (ADMIN) -> 200
  const conAdmin = await request(app, '/api/test-admin-only', {
    headers: { cookie: `session=${adminToken}` },
  });
  assert.equal(conAdmin.status, 200);
  assert.deepEqual(await conAdmin.json(), { ok: true });
});

// ----------------------------------------------------
// USER CREATION TESTS (ADMIN PROTECTION)
// ----------------------------------------------------

test('creación de usuario: usuario público no puede crear un usuario con rol ADMIN', async () => {
  const { app } = createTestApp([]);

  const response = await request(app, '/api/usuarios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Hacker',
      apellido: 'Malicioso',
      email: 'hacker@example.com',
      password: 'password123',
      rol: 'ADMIN',
    }),
  });

  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: { message: string } };
  assert.equal(body.error.message, 'No tienes permisos para crear usuarios con este rol.');
});

test('creación de usuario: registro público sin rol asigna CLIENTE por defecto', async () => {
  const { app } = createTestApp([]);

  const response = await request(app, '/api/usuarios', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Usuario',
      apellido: 'Común',
      email: 'comun@example.com',
      password: 'password123',
    }),
  });

  assert.equal(response.status, 201);
  const body = (await response.json()) as { rol: string };
  assert.equal(body.rol, 'CLIENTE');
});

test('creación de usuario: administrador autenticado puede crear usuarios con rol ADMIN', async () => {
  const admin: UsuarioRecord = {
    id: 1,
    nombre: 'Admin',
    apellido: 'Oficial',
    email: 'admin.oficial@example.com',
    passwordHash: 'scrypt$hash',
    rol: 'ADMIN',
    activo: true,
  };

  const adminToken = 'admin-secret-token';
  const session: SesionRecord = {
    id: 1,
    usuarioId: 1,
    tokenHash: hashSessionToken(adminToken),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
  };

  const { app } = createTestApp([admin], [session]);

  const response = await request(app, '/api/usuarios', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `session=${adminToken}`,
    },
    body: JSON.stringify({
      nombre: 'Nuevo',
      apellido: 'Admin',
      email: 'nuevo.admin@example.com',
      password: 'password123',
      rol: 'ADMIN',
    }),
  });

  assert.equal(response.status, 201);
  const body = (await response.json()) as { rol: string };
  assert.equal(body.rol, 'ADMIN');
});
