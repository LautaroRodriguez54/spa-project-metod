import test from 'node:test';
import assert from 'node:assert/strict';
import { hayCapacidad, trabajadoresDisponibles, type TurnoCapacidad } from '../modules/turnos/disponibilidad.js';
import { puedeCancelarCliente, validarFechaReserva } from '../modules/turnos/reglas-fecha.js';

test('profesionales disponibles preservan cobertura de otros turnos pendientes', () => {
  const personal = [{ id: 1, servicios: [1, 2] }, { id: 2, servicios: [1] }, { id: 3, servicios: [2] }];
  const turno = { inicio: 10, fin: 12, servicioId: 1, trabajadorId: null };
  const pendiente = { inicio: 10, fin: 12, servicioId: 2, trabajadorId: null };
  const ocupado = { inicio: 10, fin: 12, servicioId: 2, trabajadorId: 3 };
  assert.deepEqual(trabajadoresDisponibles(turno, [pendiente, ocupado], personal), [2]);
  assert.deepEqual(trabajadoresDisponibles(turno, [{ ...ocupado, fin: 10, inicio: 8 }], personal), [1, 2]);
  assert.deepEqual(trabajadoresDisponibles(turno, [{ ...ocupado, trabajadorId: 2 }], personal), []);
});

test('la capacidad contempla habilitaciones y reservas pendientes simultáneas', () => {
  const personal = [{ id: 1, servicios: [1, 2] }, { id: 2, servicios: [1] }];
  const pendientes: TurnoCapacidad[] = [
    { inicio: 10, fin: 11, servicioId: 1, trabajadorId: null },
    { inicio: 10, fin: 11, servicioId: 2, trabajadorId: null },
  ];
  assert.equal(hayCapacidad(pendientes, personal), true);
  assert.equal(hayCapacidad([...pendientes, pendientes[1]!], personal), false);
  assert.equal(hayCapacidad([{ ...pendientes[0]!, trabajadorId: 1 }, pendientes[1]!], personal), false);
  assert.equal(hayCapacidad([pendientes[1]!, { ...pendientes[1]!, inicio: 11, fin: 12 }], personal), true);
});

test('reserva por fechas locales, horario laboral y mes calendario', () => {
  const ahora = new Date('2027-01-25T23:00:00Z');
  assert.equal(validarFechaReserva(new Date('2027-02-01T12:00:00Z'), 60, ahora).toISOString(), '2027-02-01T13:00:00.000Z');
  assert.throws(() => validarFechaReserva(new Date('2027-01-30T12:00:00Z'), 60, ahora));
  assert.throws(() => validarFechaReserva(new Date('2027-02-01T19:30:00Z'), 60, ahora));
  assert.throws(() => validarFechaReserva(new Date('2027-02-07T12:00:00Z'), 60, ahora));
  assert.throws(() => validarFechaReserva(new Date('2027-02-26T12:00:00Z'), 60, ahora));
});

test('cancelación del cliente requiere 24 horas exactas o más', () => {
  const inicio = new Date('2027-02-01T12:00:00Z');
  assert.equal(puedeCancelarCliente(inicio, new Date('2027-01-31T12:00:00Z')), true);
  assert.equal(puedeCancelarCliente(inicio, new Date('2027-01-31T12:00:01Z')), false);
});
