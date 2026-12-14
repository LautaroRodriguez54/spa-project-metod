import { Router } from 'express';
import { AppError } from '../../errors/app-error.js';
import { createRequireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import type { TurnoRepository } from './turno.repository.js';

function id(value: unknown): number {
  const valor = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (typeof valor !== 'number' || !Number.isSafeInteger(valor) || valor < 1 || valor > 2147483647) throw new AppError('Identificador inválido.', 400);
  return valor;
}

function body(value: unknown, campos: string[]): Record<string, unknown> {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AppError('El cuerpo debe ser un objeto JSON.', 400);
  const datos = value as Record<string, unknown>;
  if (Object.keys(datos).some((campo) => !campos.includes(campo))) throw new AppError('Campo no permitido.', 400);
  return datos;
}

export function createTurnosRouter(repository: TurnoRepository, auth: AuthService): Router {
  const router = Router();
  router.get('/disponibilidad', async (req, res) => {
    const fecha = req.query['fecha'];
    if (typeof fecha !== 'string') throw new AppError('Se requiere una fecha.', 400);
    const horarios = await repository.disponibilidad(id(req.query['servicioId']), fecha);
    res.json({ fecha, horarios });
  });
  router.use(createRequireAuth(auth));
  router.get('/habilitaciones', requireRole('ADMIN'), async (_req, res) => { res.json(await repository.habilitaciones()); });
  router.get('/', async (req, res) => { res.json(await repository.listar(req.usuario!)); });
  router.get('/:id/trabajadores-disponibles', requireRole('ADMIN'), async (req, res) => { res.json(await repository.trabajadoresDisponibles(id(req.params['id']))); });
  router.post('/', requireRole('CLIENTE'), async (req, res) => {
    const datos = body(req.body, ['servicioId', 'fechaHoraInicio']);
    if (typeof datos.fechaHoraInicio !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/.test(datos.fechaHoraInicio)) throw new AppError('La fecha debe ser ISO 8601 con zona horaria y precisión de segundos.', 400);
    const inicio = new Date(datos.fechaHoraInicio);
    if (!Number.isFinite(inicio.getTime())) throw new AppError('Fecha inválida.', 400);
    res.status(201).json(await repository.crear(req.usuario!, id(datos.servicioId), inicio));
  });
  router.post('/:id/asignar', requireRole('ADMIN'), async (req, res) => {
    const datos = body(req.body, ['trabajadorId']);
    res.json(await repository.actuar(req.usuario!, id(req.params['id']), 'asignar', id(datos.trabajadorId)));
  });
  for (const accion of ['confirmar', 'rechazar', 'cancelar', 'completar'] as const) {
    const roles = accion === 'cancelar' ? requireRole('CLIENTE', 'ADMIN')
      : accion === 'completar' ? requireRole('TRABAJADOR', 'ADMIN')
      : requireRole('TRABAJADOR');
    router.post(`/:id/${accion}`, roles, async (req, res) => {
      const datos = body(req.body, accion === 'cancelar' ? ['motivo'] : []);
      if (datos.motivo !== undefined && (typeof datos.motivo !== 'string' || datos.motivo.length > 500)) throw new AppError('Motivo inválido.', 400);
      res.json(await repository.actuar(req.usuario!, id(req.params['id']), accion, undefined, datos.motivo as string | undefined));
    });
  }
  router.put('/trabajadores/:trabajadorId/servicios/:servicioId', requireRole('ADMIN'), async (req, res) => {
    body(req.body, []);
    await repository.habilitar(id(req.params['trabajadorId']), id(req.params['servicioId']));
    res.status(204).end();
  });
  router.delete('/trabajadores/:trabajadorId/servicios/:servicioId', requireRole('ADMIN'), async (req, res) => {
    await repository.deshabilitar(id(req.params['trabajadorId']), id(req.params['servicioId']));
    res.status(204).end();
  });
  return router;
}
