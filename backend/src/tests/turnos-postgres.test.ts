import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { PostgresTurnoRepository } from '../modules/turnos/turno.repository.js';
import { PrismaUsuarioRepository } from '../modules/usuarios/usuario.repository.js';
import type { UsuarioResponse } from '../modules/usuarios/usuario.types.js';

// Solo se habilita con una base vacía creada específicamente para esta prueba.
const url = process.env['TURNOS_TEST_DATABASE_URL'];
test('turnos PostgreSQL: capacidad concurrente y transiciones', { skip: !url }, async () => {
  if (!url) return;
  const destino = new URL(url);
  if (!['127.0.0.1', 'localhost', '::1'].includes(destino.hostname) || destino.pathname !== '/sentirse_bien_test_aislada') throw new Error('La prueba exige una base local aislada llamada sentirse_bien_test_aislada.');
  process.env['DATABASE_URL'] = url;
  const pool = new pg.Pool({ connectionString: url });
  const repo = new PostgresTurnoRepository();
  const usuarios = new PrismaUsuarioRepository();
  const cliente: UsuarioResponse = { id: 1, nombre: 'Cliente', apellido: 'Prueba', email: 'cliente@example.test', rol: 'CLIENTE', activo: true };
  const admin: UsuarioResponse = { ...cliente, id: 2, rol: 'ADMIN' };
  const trabajador: UsuarioResponse = { ...cliente, id: 3, rol: 'TRABAJADOR' };
  try {
    await pool.query(`CREATE TABLE public.usuario (id int PRIMARY KEY, rol text NOT NULL, activo boolean NOT NULL);
      CREATE TABLE public.servicio (id int PRIMARY KEY, "duracionMinutos" int NOT NULL, activo boolean NOT NULL);
      CREATE TABLE public."trabajadorServicio" ("trabajadorId" int NOT NULL, "servicioId" int NOT NULL, PRIMARY KEY ("trabajadorId", "servicioId"));
      CREATE TABLE public.turno (id serial PRIMARY KEY, "clienteId" int NOT NULL, "trabajadorId" int, "servicioId" int NOT NULL, "fechaHoraInicio" timestamptz NOT NULL, "fechaHoraFin" timestamptz NOT NULL, estado text NOT NULL, "motivoCancelacion" text, "createdAt" timestamptz NOT NULL DEFAULT now());
      INSERT INTO public.usuario VALUES (1,'CLIENTE',true),(2,'ADMIN',true),(3,'TRABAJADOR',true);
      INSERT INTO public.servicio VALUES (1,60,true);`);
    await repo.habilitar(3, 1);
    const ahora = new Date();
    const fecha = new Date(ahora.getTime() + 8 * 86400000);
    while (fecha.getUTCDay() === 0) fecha.setUTCDate(fecha.getUTCDate() + 1);
    fecha.setUTCHours(12, 0, 0, 0);
    const reservas = await Promise.allSettled([repo.crear(cliente, 1, fecha), repo.crear(cliente, 1, fecha)]);
    assert.equal(reservas.filter((x) => x.status === 'fulfilled').length, 1);
    const creado = reservas.find((x) => x.status === 'fulfilled');
    assert.ok(creado && creado.status === 'fulfilled');
    await assert.rejects(usuarios.update(3, { activo: false }), /reservas pendientes sin cobertura/);
    await assert.rejects(usuarios.update(3, { rol: 'CLIENTE' }), /reservas pendientes sin cobertura/);
    await pool.query("INSERT INTO public.usuario VALUES (4,'TRABAJADOR',true)");
    await repo.habilitar(4, 1);
    await usuarios.update(4, { rol: 'CLIENTE' });
    assert.equal((await pool.query<{ rol: string }>('SELECT rol FROM public.usuario WHERE id=4')).rows[0]?.rol, 'CLIENTE');
    const asignado = await repo.actuar(admin, creado.value.id, 'asignar', 3);
    assert.equal(asignado.estado, 'ASIGNADO');
    await assert.rejects(usuarios.update(3, { activo: false }), /turnos activos asignados/);
    await assert.rejects(repo.actuar(cliente, asignado.id, 'confirmar'));
    assert.equal((await repo.actuar(trabajador, asignado.id, 'rechazar')).estado, 'PENDIENTE_ASIGNACION');
    await repo.actuar(admin, asignado.id, 'asignar', 3);
    assert.equal((await repo.actuar(trabajador, asignado.id, 'confirmar')).estado, 'CONFIRMADO');
    assert.equal((await repo.actuar(cliente, asignado.id, 'cancelar')).estado, 'CANCELADO');
    await usuarios.update(3, { activo: false });
    assert.equal((await pool.query<{ activo: boolean }>('SELECT activo FROM public.usuario WHERE id=3')).rows[0]?.activo, false);
    await usuarios.update(3, { activo: true });
    const carrera = await Promise.allSettled([repo.crear(cliente, 1, fecha), usuarios.update(3, { activo: false })]);
    assert.equal(carrera.filter((resultado) => resultado.status === 'fulfilled').length, 1);
  } finally {
    await repo.close();
    await usuarios.close();
    await pool.end();
  }
});
