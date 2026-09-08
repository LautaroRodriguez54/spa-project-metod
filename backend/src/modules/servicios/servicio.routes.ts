import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { createServicioController } from './servicio.controller.js';
import type { ServicioService } from './servicio.service.js';

export function createServiciosRouter(
  service: ServicioService,
  authService: AuthService,
): Router {
  const router = Router();
  const controller = createServicioController(service);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);

  const requireAuth = createRequireAuth(authService);
  const requireAdmin = requireRole('ADMIN');

  router.post('/', requireAuth, requireAdmin, controller.create);
  router.patch('/:id', requireAuth, requireAdmin, controller.update);
  router.delete('/:id', requireAuth, requireAdmin, controller.deactivate);

  return router;
}