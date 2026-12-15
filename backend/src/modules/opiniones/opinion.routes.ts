import { Router } from 'express';
import { resumenOpiniones } from './resumen-ia.js';
import pg from 'pg';
import { AppError } from '../../errors/app-error.js';
import { createRequireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';

export interface OpinionRepository {
  listar(modo: 'publicas' | 'todas' | 'mias', clienteId?: number): Promise<unknown[]>;
  crear(clienteId: number, turnoId: number, puntuacion: number, comentario: string): Promise<unknown>;
  visibilidad(id: number, visible: boolean): Promise<void>;
}

export class PostgresOpinionRepository implements OpinionRepository {
  private pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'] });
  async listar(modo: 'publicas' | 'todas' | 'mias', clienteId?: number): Promise<unknown[]> {
    const resultado = await this.pool.query(`SELECT o.id, o."turnoId", o.puntuacion, o.comentario, o.visible, o."createdAt", u.nombre AS "clienteNombre", s.nombre AS "servicioNombre" FROM public.opinion o JOIN public.usuario u ON u.id=o."clienteId" JOIN public.turno t ON t.id=o."turnoId" JOIN public.servicio s ON s.id=t."servicioId" WHERE ($1='todas' OR ($1='publicas' AND o.visible=true) OR ($1='mias' AND o."clienteId"=$2)) ORDER BY o."createdAt" DESC, o.id DESC`, [modo, clienteId ?? null]);
    return resultado.rows;
  }
  async crear(clienteId: number, turnoId: number, puntuacion: number, comentario: string): Promise<unknown> {
      const result = await this.pool.query(`INSERT INTO public.opinion ("clienteId", "turnoId", puntuacion, comentario) SELECT $1, t.id, $3, $4 FROM public.turno t WHERE t.id=$2 AND t."clienteId"=$1 AND t.estado='COMPLETADO' ON CONFLICT ("turnoId") DO NOTHING RETURNING id, "turnoId", puntuacion, comentario, visible`, [clienteId, turnoId, puntuacion, comentario]);
      if (!result.rowCount) {
        const turno = await this.pool.query(`SELECT id FROM public.turno WHERE id=$1 AND "clienteId"=$2 AND estado='COMPLETADO'`, [turnoId, clienteId]);
        if (!turno.rowCount) throw new AppError('Solo podés opinar sobre tus turnos completados.', 403);
        throw new AppError('Ya existe una opinión para este turno.', 409);
      }
      return result.rows[0];
  }
  async visibilidad(id: number, visible: boolean): Promise<void> {
    const result = await this.pool.query('UPDATE public.opinion SET visible=$2 WHERE id=$1', [id, visible]);
    if (!result.rowCount) throw new AppError('Opinión no encontrada.', 404);
  }
}

function identificador(value: unknown): number {
  const n = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1 || n > 2147483647) throw new AppError('Identificador inválido.', 400);
  return n;
}
function campos(value: unknown, permitidos: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AppError('El cuerpo debe ser un objeto JSON.', 400);
  const data = value as Record<string, unknown>;
  if (Object.keys(data).some((key) => !permitidos.includes(key))) throw new AppError('Campo no permitido.', 400);
  return data;
}
export function createOpinionesRouter(repository: OpinionRepository, auth: AuthService): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await repository.listar('publicas')); });
  router.use(createRequireAuth(auth));
  router.get('/mias', requireRole('CLIENTE'), async (req, res) => { res.json(await repository.listar('mias', req.usuario!.id)); });
  router.get('/administracion', requireRole('ADMIN'), async (_req, res) => { res.json(await repository.listar('todas')); });
  router.post('/administracion/resumen', requireRole('ADMIN'), async (req, res) => {
    const data = campos(req.body, ['fuente']);
    if (data.fuente !== 'spa' && data.fuente !== 'demo') throw new AppError('Fuente de opiniones inválida.', 400);
    const opiniones = data.fuente === 'spa' ? await repository.listar('todas') : [];
    res.json(await resumenOpiniones(data.fuente, opiniones));
  });
  router.post('/', requireRole('CLIENTE'), async (req, res) => {
    const data = campos(req.body, ['turnoId', 'puntuacion', 'comentario']);
    if (typeof data.puntuacion !== 'number' || !Number.isInteger(data.puntuacion) || data.puntuacion < 1 || data.puntuacion > 5) throw new AppError('La puntuación debe ser un número entero entre 1 y 5.', 400);
    if (typeof data.comentario !== 'string' || data.comentario.trim().length < 5 || data.comentario.trim().length > 500) throw new AppError('El comentario debe tener entre 5 y 500 caracteres.', 400);
    res.status(201).json(await repository.crear(req.usuario!.id, identificador(data.turnoId), data.puntuacion, data.comentario.trim()));
  });
  router.patch('/:id/visibilidad', requireRole('ADMIN'), async (req, res) => {
    const data = campos(req.body, ['visible']);
    if (typeof data.visible !== 'boolean') throw new AppError('La visibilidad debe ser verdadera o falsa.', 400);
    await repository.visibilidad(identificador(req.params['id']), data.visible);
    res.status(204).end();
  });
  return router;
}
