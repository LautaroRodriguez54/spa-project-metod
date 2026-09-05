import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import type { Express } from 'express';
import { createApp } from '../app.js';
import type { ServicioRepository } from '../modules/servicios/servicio.repository.js';
import { ServicioService } from '../modules/servicios/servicio.service.js';
import type { ServicioRecord } from '../modules/servicios/servicio.types.js';

class MemoryServicioRepository implements ServicioRepository {
  private nextId = 3;
  private readonly records: ServicioRecord[];

  constructor(records: ServicioRecord[]) {
    this.records = records.map(clone);
  }

  async listActive(): Promise<ServicioRecord[]> {
    return this.records.filter((servicio) => servicio.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id - b.id).map(clone);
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

function appWith(records: ServicioRecord[]): Express {
  return createApp({ servicioService: new ServicioService(new MemoryServicioRepository(records)) });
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

const active: ServicioRecord = { id: 1, nombre: 'Masaje', descripcion: 'Relajante', duracionMinutos: 60, precio: '15000.50', activo: true };
const inactive: ServicioRecord = { id: 2, nombre: 'Servicio archivado', descripcion: null, duracionMinutos: 30, precio: '5000', activo: false };

test('lista sólo los servicios activos', async () => {
  const response = await request(appWith([active, inactive]), '/api/servicios');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [{ id: 1, nombre: 'Masaje', descripcion: 'Relajante', duracion: 60, precio: '15000.50', activo: true }]);
});

test('obtiene un servicio existente', async () => {
  const response = await request(appWith([active]), '/api/servicios/1');
  assert.equal(response.status, 200);
  assert.equal((await response.json() as { nombre: string }).nombre, 'Masaje');
});

test('informa 404 al pedir un servicio inexistente', async () => {
  assert.equal((await request(appWith([]), '/api/servicios/99')).status, 404);
});

test('crea un servicio válido y lo deja activo', async () => {
  const response = await request(appWith([]), '/api/servicios', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Yoga', descripcion: 'Individual', duracion: 45, precio: '12000.75' }) });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: 3, nombre: 'Yoga', descripcion: 'Individual', duracion: 45, precio: '12000.75', activo: true });
});

test('rechaza una creación inválida', async () => {
  const response = await request(appWith([]), '/api/servicios', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: '', duracion: 30, precio: 100 }) });
  assert.equal(response.status, 400);
});

test('actualiza únicamente los campos enviados', async () => {
  const response = await request(appWith([active]), '/api/servicios/1', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ duracion: 90, precio: '20000.00' }) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: 1, nombre: 'Masaje', descripcion: 'Relajante', duracion: 90, precio: '20000.00', activo: true });
});

test('hace baja lógica y no lista el servicio desactivado', async () => {
  const app = appWith([active]);
  assert.equal((await request(app, '/api/servicios/1', { method: 'DELETE' })).status, 204);
  assert.deepEqual(await (await request(app, '/api/servicios')).json(), []);
});

function clone(servicio: ServicioRecord): ServicioRecord {
  return { ...servicio };
}
