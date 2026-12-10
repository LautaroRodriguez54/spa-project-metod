import test from 'node:test';
import assert from 'node:assert/strict';
import { createReservasApi } from '../../frontend/src/services/reservas.ts';
import { ApiError } from '../../frontend/src/services/auth.ts';

const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });

test('carga el catálogo y rechaza una respuesta inválida', async () => {
  const api = createReservasApi(async (url, options) => { assert.equal(url, '/api/servicios'); assert.equal(options.credentials, 'same-origin'); return json([{ id: 1, nombre: 'Masaje' }]); });
  assert.equal((await api.servicios())[0].nombre, 'Masaje');
  await assert.rejects(createReservasApi(async () => json({})).servicios(), /respuesta de servicios/);
});

test('consulta disponibilidad con el servicio y fecha seleccionados', async () => {
  const api = createReservasApi(async (url) => { assert.equal(url, '/api/turnos/disponibilidad?servicioId=7&fecha=2027-01-08'); return json({ fecha: '2027-01-08', horarios: [{ hora: '09:00', inicio: '2027-01-08T12:00:00.000Z' }] }); });
  assert.equal((await api.disponibilidad(7, '2027-01-08'))[0].hora, '09:00');
});

test('reserva con cookie y fecha compatible con la API', async () => {
  const api = createReservasApi(async (url, options) => { assert.equal(url, '/api/turnos'); assert.equal(options.credentials, 'same-origin'); assert.equal(options.method, 'POST'); assert.deepEqual(JSON.parse(options.body), { servicioId: 7, fechaHoraInicio: '2027-01-08T12:00:00Z' }); return json({ id: 1, estado: 'PENDIENTE_ASIGNACION' }, 201); });
  assert.equal((await api.reservar(7, '2027-01-08T12:00:00.000Z')).estado, 'PENDIENTE_ASIGNACION');
});

test('conserva conflictos de capacidad y comunica problemas de red', async () => {
  await assert.rejects(createReservasApi(async () => json({ error: { message: 'Sin capacidad' } }, 409)).reservar(1, '2027-01-08T12:00:00Z'), (error) => error instanceof ApiError && error.status === 409);
  await assert.rejects(createReservasApi(async () => { throw new Error('offline'); }).servicios(), /No se pudo conectar/);
});
