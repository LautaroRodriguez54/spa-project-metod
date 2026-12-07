import { db } from '../../prisma/db.js';
import type { Rol, UsuarioRecord } from './usuario.types.js';
import pg from 'pg';
import { AppError } from '../../errors/app-error.js';
import { hayCapacidad, type TurnoCapacidad, type TrabajadorHabilitado } from '../turnos/disponibilidad.js';

export interface UsuarioRepository {
  findById(id: number): Promise<UsuarioRecord | null>;
  findByEmail(email: string): Promise<UsuarioRecord | null>;
  findByRole(rol: Rol): Promise<UsuarioRecord[]>;
  create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord>;
  update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void>;
}

export class PrismaUsuarioRepository implements UsuarioRepository {
  private pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'] });

  async close(): Promise<void> { await this.pool.end(); }
  async findById(id: number): Promise<UsuarioRecord | null> {
    return db.orm.public.Usuario.where({ id }).first();
  }

  async findByEmail(email: string): Promise<UsuarioRecord | null> {
    return db.orm.public.Usuario.where({ email }).first();
  }

  async findByRole(rol: Rol): Promise<UsuarioRecord[]> {
    return db.orm.public.Usuario.where({ rol, activo: true }).all();
  }

  async create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord> {
    return db.orm.public.Usuario.create(data);
  }

  async update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Comparte el bloqueo transaccional de reservas, asignaciones y habilitaciones.
      await client.query('SELECT pg_advisory_xact_lock($1)', [20261207]);
      const actual = await client.query<{ rol: Rol; activo: boolean }>('SELECT rol, activo FROM public.usuario WHERE id=$1 FOR UPDATE', [id]);
      const usuario = actual.rows[0];
      if (!usuario) throw new AppError('Usuario no encontrado.', 404);
      if (usuario.rol === 'TRABAJADOR' && usuario.activo && (data.activo === false || (data.rol !== undefined && data.rol !== 'TRABAJADOR'))) {
        await verificarCobertura(client, id);
      }
      const campos = (['nombre', 'apellido', 'email', 'rol', 'activo'] as const).filter((campo) => data[campo] !== undefined);
      if (campos.length) {
        const valores = campos.map((campo) => data[campo]);
        await client.query(`UPDATE public.usuario SET ${campos.map((campo, index) => `"${campo}"=$${index + 2}`).join(', ')} WHERE id=$1`, [id, ...valores]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
}

async function verificarCobertura(client: pg.PoolClient, trabajadorId: number): Promise<void> {
  const reservas = await client.query<{ servicioId: number; trabajadorId: number | null; fechaHoraInicio: Date; fechaHoraFin: Date; dia: string }>(
    `SELECT "servicioId", "trabajadorId", "fechaHoraInicio", "fechaHoraFin", ("fechaHoraInicio" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date::text AS dia
     FROM public.turno WHERE estado IN ('PENDIENTE_ASIGNACION','ASIGNADO','CONFIRMADO') AND "fechaHoraFin" > now()`,
  );
  if (reservas.rows.some((turno) => turno.trabajadorId === trabajadorId)) {
    throw new AppError('El trabajador tiene turnos activos asignados; reasígnalos o cancélalos antes de cambiar su rol o desactivarlo.', 409);
  }
  const habilitados = await client.query<{ id: number; servicioId: number }>(
    `SELECT u.id, ts."servicioId" FROM public.usuario u JOIN public."trabajadorServicio" ts ON ts."trabajadorId"=u.id
     WHERE u.rol='TRABAJADOR' AND u.activo=true AND u.id<>$1`, [trabajadorId],
  );
  const porId = new Map<number, number[]>();
  for (const fila of habilitados.rows) { const servicios = porId.get(fila.id) ?? []; servicios.push(fila.servicioId); porId.set(fila.id, servicios); }
  const trabajadores: TrabajadorHabilitado[] = [...porId].map(([id, servicios]) => ({ id, servicios }));
  const dias = new Map<string, TurnoCapacidad[]>();
  for (const turno of reservas.rows) {
    const turnos = dias.get(turno.dia) ?? [];
    turnos.push({ inicio: turno.fechaHoraInicio.getTime(), fin: turno.fechaHoraFin.getTime(), servicioId: turno.servicioId, trabajadorId: turno.trabajadorId });
    dias.set(turno.dia, turnos);
  }
  if ([...dias.values()].some((turnos) => !hayCapacidad(turnos, trabajadores))) {
    throw new AppError('El cambio dejaría reservas pendientes sin cobertura.', 409);
  }
}
