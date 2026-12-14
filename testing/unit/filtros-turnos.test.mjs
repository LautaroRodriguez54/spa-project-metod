import test from 'node:test';
import assert from 'node:assert/strict';
import { filtrarTurnos, clientePuedeCancelar } from '../../frontend/src/services/filtros-turnos.ts';

const ahora = Date.parse('2027-01-01T12:00:00Z');
const base = { id: 1, clienteNombre: 'Ana Pérez', servicioNombre: 'Masaje', trabajadorNombre: 'Luis', estado: 'CONFIRMADO', fechaHoraInicio: '2027-01-03T12:00:00Z' };
test('filtra por estado, fecha y búsqueda sin alterar la lista original', () => {
  const historial = { ...base, id: 2, estado: 'CANCELADO' };
  const atrasado = { ...base, id: 3, fechaHoraInicio: '2026-12-31T12:00:00Z' };
  const lista = [base, historial, atrasado];
  assert.deepEqual(filtrarTurnos(lista, 'proximos', '', ahora).map((t) => t.id), [1]);
  assert.deepEqual(filtrarTurnos(lista, 'historial', '', ahora).map((t) => t.id), [2, 3]);
  assert.deepEqual(filtrarTurnos(lista, 'CANCELADO', '  MASAJE ', ahora).map((t) => t.id), [2]);
  assert.equal(filtrarTurnos(lista, 'todos', 'otro', ahora).length, 0);
  assert.equal(lista.length, 3);
});

test('solo permite al cliente cancelar turnos activos con al menos 24 horas de anticipación', () => {
  assert.equal(clientePuedeCancelar({ ...base, fechaHoraInicio: '2027-01-02T12:00:00Z' }, ahora), true);
  assert.equal(clientePuedeCancelar({ ...base, fechaHoraInicio: '2027-01-02T11:59:59Z' }, ahora), false);
  assert.equal(clientePuedeCancelar({ ...base, estado: 'CANCELADO' }, ahora), false);
});
