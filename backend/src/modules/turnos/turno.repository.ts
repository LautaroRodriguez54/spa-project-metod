import 'dotenv/config';
import pg from 'pg';
import { AppError } from '../../errors/app-error.js';
import { hayCapacidad, trabajadoresDisponibles, type TurnoCapacidad, type TrabajadorHabilitado } from './disponibilidad.js';
import { puedeCancelarCliente, validarFechaReserva } from './reglas-fecha.js';
import { calcularHorarios, type HorarioDisponible } from './horarios-disponibles.js';
import type { UsuarioResponse } from '../usuarios/usuario.types.js';

type Estado = 'PENDIENTE_ASIGNACION' | 'ASIGNADO' | 'CONFIRMADO' | 'CANCELADO' | 'COMPLETADO';
interface Turno {
  id: number; clienteId: number; trabajadorId: number | null; servicioId: number;
  fechaHoraInicio: Date; fechaHoraFin: Date; estado: Estado; motivoCancelacion: string | null;
}
type Accion = 'asignar' | 'confirmar' | 'rechazar' | 'cancelar' | 'completar';

export interface TurnoRepository {
  disponibilidad(servicioId: number, fecha: string): Promise<HorarioDisponible[]>;
  trabajadoresDisponibles(id: number): Promise<number[]>;
  listar(usuario: UsuarioResponse): Promise<Turno[]>;
  crear(usuario: UsuarioResponse, servicioId: number, inicio: Date): Promise<Turno>;
  actuar(usuario: UsuarioResponse, id: number, accion: Accion, trabajadorId?: number, motivo?: string): Promise<Turno>;
  habilitar(trabajadorId: number, servicioId: number): Promise<void>;
  habilitaciones(): Promise<{ trabajadorId: number; servicioId: number }[]>;
  deshabilitar(trabajadorId: number, servicioId: number): Promise<void>;
}

export class PostgresTurnoRepository implements TurnoRepository {
  private pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'] });

  async close(): Promise<void> { await this.pool.end(); }

  async disponibilidad(servicioId: number, fecha: string): Promise<HorarioDisponible[]> {
    // Parsear antes de consultar: se evita que PostgreSQL interprete fechas ambiguas.
    calcularHorarios(fecha, servicioId, 1, [], []);
    return this.transaccion(async (client) => {
      const result = await client.query<{ duracionMinutos: number }>('SELECT "duracionMinutos" FROM public.servicio WHERE id=$1 AND activo=true', [servicioId]);
      if (!result.rows[0]) throw new AppError('Servicio activo no encontrado.', 404);
      const { existentes, trabajadores } = await cargarCapacidad(client, fecha);
      return calcularHorarios(fecha, servicioId, result.rows[0].duracionMinutos, existentes, trabajadores);
    });
  }

  async trabajadoresDisponibles(id: number): Promise<number[]> {
    return this.transaccion(async (client) => {
      const turno = (await client.query<Turno>('SELECT * FROM public.turno WHERE id=$1', [id])).rows[0];
      if (!turno) throw new AppError('Turno no encontrado.', 404);
      if (turno.estado !== 'PENDIENTE_ASIGNACION' || turno.fechaHoraInicio.getTime() <= Date.now()) throw new AppError('El turno no se puede asignar.', 409);
      const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(turno.fechaHoraInicio);
      const { existentes, trabajadores } = await cargarCapacidad(client, fecha, turno.id);
      return trabajadoresDisponibles({ inicio: turno.fechaHoraInicio.getTime(), fin: turno.fechaHoraFin.getTime(), servicioId: turno.servicioId, trabajadorId: null }, existentes, trabajadores);
    });
  }

  private async transaccion<T>(operacion: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Todas las mutaciones de turnos y habilitaciones usan el mismo bloqueo transaccional.
      await client.query('SELECT pg_advisory_xact_lock($1)', [20261207]);
      const resultado = await operacion(client);
      await client.query('COMMIT');
      return resultado;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }

  async listar(usuario: UsuarioResponse): Promise<Turno[]> {
    const resultado = await this.pool.query<Turno>(
      `SELECT t.*, s.nombre AS "servicioNombre", c.nombre || ' ' || c.apellido AS "clienteNombre", CASE WHEN w.id IS NULL THEN NULL ELSE w.nombre || ' ' || w.apellido END AS "trabajadorNombre" FROM public.turno t JOIN public.servicio s ON s.id=t."servicioId" JOIN public.usuario c ON c.id=t."clienteId" LEFT JOIN public.usuario w ON w.id=t."trabajadorId" WHERE ($1 = 'ADMIN' OR ($1 = 'CLIENTE' AND t."clienteId" = $2) OR ($1 = 'TRABAJADOR' AND t."trabajadorId" = $2)) ORDER BY t."fechaHoraInicio", t.id`,
      [usuario.rol, usuario.id],
    );
    return resultado.rows;
  }

  async crear(usuario: UsuarioResponse, servicioId: number, inicio: Date): Promise<Turno> {
    return this.transaccion(async (client) => {
      const servicio = await client.query<{ duracionMinutos: number }>('SELECT "duracionMinutos" FROM public.servicio WHERE id = $1 AND activo = true', [servicioId]);
      if (!servicio.rows[0]) throw new AppError('Servicio activo no encontrado.', 404);
      const fin = validarFechaReserva(inicio, servicio.rows[0].duracionMinutos);
      const nuevo: TurnoCapacidad = { inicio: inicio.getTime(), fin: fin.getTime(), servicioId, trabajadorId: null };
      await comprobarCapacidad(client, nuevo);
      const resultado = await client.query<Turno>('INSERT INTO public.turno ("clienteId", "servicioId", "fechaHoraInicio", "fechaHoraFin", estado) VALUES ($1,$2,$3,$4,\'PENDIENTE_ASIGNACION\') RETURNING *', [usuario.id, servicioId, inicio, fin]);
      return resultado.rows[0]!;
    });
  }

  async actuar(usuario: UsuarioResponse, id: number, accion: Accion, trabajadorId?: number, motivo?: string): Promise<Turno> {
    return this.transaccion(async (client) => {
      const actual = (await client.query<Turno>('SELECT * FROM public.turno WHERE id = $1 FOR UPDATE', [id])).rows[0];
      if (!actual) throw new AppError('Turno no encontrado.', 404);
      const ahora = Date.now();
      let estado: Estado = actual.estado;
      let asignado = actual.trabajadorId;
      let cancelacion = actual.motivoCancelacion;
      if (accion === 'asignar') {
        if (usuario.rol !== 'ADMIN') throw new AppError('No tienes permisos suficientes.', 403);
        if (estado !== 'PENDIENTE_ASIGNACION' || actual.fechaHoraInicio.getTime() <= ahora) throw new AppError('El turno no se puede asignar.', 409);
        if (!trabajadorId) throw new AppError('Se requiere trabajadorId.', 400);
        await comprobarCapacidad(client, { inicio: actual.fechaHoraInicio.getTime(), fin: actual.fechaHoraFin.getTime(), servicioId: actual.servicioId, trabajadorId }, id);
        asignado = trabajadorId; estado = 'ASIGNADO';
      } else if (accion === 'confirmar' || accion === 'rechazar') {
        if (usuario.rol !== 'TRABAJADOR' || actual.trabajadorId !== usuario.id) throw new AppError('No tienes permisos suficientes.', 403);
        if (estado !== 'ASIGNADO' || actual.fechaHoraInicio.getTime() <= ahora) throw new AppError('El turno no admite esta acción.', 409);
        if (accion === 'confirmar') estado = 'CONFIRMADO';
        else { estado = 'PENDIENTE_ASIGNACION'; asignado = null; }
      } else if (accion === 'cancelar') {
        if (usuario.rol !== 'ADMIN' && !(usuario.rol === 'CLIENTE' && actual.clienteId === usuario.id)) throw new AppError('No tienes permisos suficientes.', 403);
        if (!['PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO'].includes(estado) || actual.fechaHoraInicio.getTime() <= ahora) throw new AppError('El turno no se puede cancelar.', 409);
        if (usuario.rol === 'CLIENTE' && !puedeCancelarCliente(actual.fechaHoraInicio)) throw new AppError('La cancelación requiere 24 horas de anticipación.', 409);
        if (usuario.rol === 'ADMIN' && !motivo?.trim()) throw new AppError('El administrador debe indicar un motivo.', 400);
        estado = 'CANCELADO'; cancelacion = motivo?.trim() || null;
      } else {
        if (usuario.rol !== 'ADMIN' && !(usuario.rol === 'TRABAJADOR' && actual.trabajadorId === usuario.id)) throw new AppError('No tienes permisos suficientes.', 403);
        if (estado !== 'CONFIRMADO' || actual.fechaHoraFin.getTime() > ahora) throw new AppError('Solo se completa un turno confirmado después de su finalización.', 409);
        estado = 'COMPLETADO';
      }
      const resultado = await client.query<Turno>('UPDATE public.turno SET estado=$2, "trabajadorId"=$3, "motivoCancelacion"=$4 WHERE id=$1 RETURNING *', [id, estado, asignado, cancelacion]);
      return resultado.rows[0]!;
    });
  }

  async habilitar(trabajadorId: number, servicioId: number): Promise<void> {
    await this.transaccion(async (client) => {
      const trabajador = await client.query('SELECT id FROM public.usuario WHERE id=$1 AND rol=\'TRABAJADOR\' AND activo=true', [trabajadorId]);
      const servicio = await client.query('SELECT id FROM public.servicio WHERE id=$1 AND activo=true', [servicioId]);
      if (!trabajador.rowCount || !servicio.rowCount) throw new AppError('Trabajador o servicio activo no encontrado.', 404);
      await client.query('INSERT INTO public."trabajadorServicio" ("trabajadorId", "servicioId") VALUES ($1,$2) ON CONFLICT DO NOTHING', [trabajadorId, servicioId]);
    });
  }

  async habilitaciones(): Promise<{ trabajadorId: number; servicioId: number }[]> {
    const resultado = await this.pool.query<{ trabajadorId: number; servicioId: number }>('SELECT "trabajadorId", "servicioId" FROM public."trabajadorServicio"');
    return resultado.rows;
  }

  async deshabilitar(trabajadorId: number, servicioId: number): Promise<void> {
    await this.transaccion(async (client) => {
      const eliminada = await client.query('DELETE FROM public."trabajadorServicio" WHERE "trabajadorId"=$1 AND "servicioId"=$2', [trabajadorId, servicioId]);
      if (!eliminada.rowCount) return;
      const fechas = await client.query<{ fecha: string }>(`SELECT DISTINCT to_char("fechaHoraInicio" AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') AS fecha FROM public.turno WHERE estado IN ('PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO') AND "fechaHoraFin" > NOW()`);
      for (const { fecha } of fechas.rows) {
        const { existentes, trabajadores } = await cargarCapacidad(client, fecha);
        if (!hayCapacidad(existentes.filter((turno) => turno.fin > Date.now()), trabajadores)) throw new AppError('No se puede quitar la habilitación: hay turnos activos que quedarían sin cobertura.', 409);
      }
    });
  }
}

async function comprobarCapacidad(client: pg.PoolClient, nuevo: TurnoCapacidad, excluirId?: number): Promise<void> {
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nuevo.inicio));
  const { existentes, trabajadores } = await cargarCapacidad(client, fecha, excluirId);
  if (!hayCapacidad([...existentes, nuevo], trabajadores)) throw new AppError('No hay capacidad disponible para este turno.', 409);
}

async function cargarCapacidad(client: pg.PoolClient, fecha: string, excluirId?: number): Promise<{ existentes: TurnoCapacidad[]; trabajadores: TrabajadorHabilitado[] }> {
  // El día completo evita omitir cadenas de reservas pendientes que se solapan.
  const turnos = await client.query<Turno>('SELECT * FROM public.turno WHERE estado IN (\'PENDIENTE_ASIGNACION\',\'ASIGNADO\',\'CONFIRMADO\') AND ("fechaHoraInicio" AT TIME ZONE \'America/Argentina/Buenos_Aires\')::date = $1::date AND ($2::int IS NULL OR id <> $2)', [fecha, excluirId ?? null]);
  const habilitados = await client.query<{ id: number; servicioId: number }>('SELECT u.id, ts."servicioId" FROM public.usuario u JOIN public."trabajadorServicio" ts ON ts."trabajadorId"=u.id WHERE u.rol=\'TRABAJADOR\' AND u.activo=true');
  const porId = new Map<number, number[]>();
  for (const trabajador of habilitados.rows) { const servicios = porId.get(trabajador.id) ?? []; servicios.push(trabajador.servicioId); porId.set(trabajador.id, servicios); }
  const trabajadores: TrabajadorHabilitado[] = [...porId].map(([id, servicios]) => ({ id, servicios }));
  const existentes: TurnoCapacidad[] = turnos.rows.map((t) => ({ inicio: t.fechaHoraInicio.getTime(), fin: t.fechaHoraFin.getTime(), servicioId: t.servicioId, trabajadorId: t.trabajadorId }));
  return { existentes, trabajadores };
}
