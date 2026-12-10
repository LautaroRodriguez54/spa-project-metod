import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularHorarios } from '../modules/turnos/horarios-disponibles.js';

const ahora = new Date('2027-01-01T15:00:00Z');
const trabajadores = [{ id: 1, servicios: [1] }];

test('ofrece inicios cada 15 minutos, dentro de la jornada y con duración real', () => {
  const horarios = calcularHorarios('2027-01-08', 1, 60, [], trabajadores, ahora);
  assert.equal(horarios[0]?.hora, '09:00');
  assert.equal(horarios[1]?.hora, '09:15');
  assert.equal(horarios.at(-1)?.hora, '16:00');
  assert.equal(horarios[0]?.inicio, '2027-01-08T12:00:00.000Z');
});

test('las reservas pendientes ocupan capacidad y se respetan habilitaciones', () => {
  const inicio = Date.parse('2027-01-08T13:00:00Z');
  const turnos = [{ inicio, fin: inicio + 3600000, servicioId: 1, trabajadorId: null }];
  const horarios = calcularHorarios('2027-01-08', 1, 60, turnos, trabajadores, ahora);
  assert.ok(!horarios.some((h) => h.hora === '09:15' || h.hora === '10:00'));
  assert.ok(horarios.some((h) => h.hora === '09:00'));
  assert.ok(horarios.some((h) => h.hora === '11:00'));
  assert.equal(calcularHorarios('2027-01-08', 2, 60, [], trabajadores, ahora).length, 0);
});

test('rechaza fechas inválidas y no ofrece turnos en domingo ni fuera del plazo', () => {
  assert.throws(() => calcularHorarios('2027-02-30', 1, 60, [], trabajadores, ahora));
  assert.deepEqual(calcularHorarios('2027-01-10', 1, 60, [], trabajadores, ahora), []);
  assert.deepEqual(calcularHorarios('2027-01-07', 1, 60, [], trabajadores, ahora), []);
  assert.deepEqual(calcularHorarios('2027-02-02', 1, 60, [], trabajadores, ahora), []);
});
