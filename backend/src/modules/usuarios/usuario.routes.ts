import { Router } from 'express';
import {
  createOptionalAuth,
  createRequireAuth,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { createUsuarioController } from './usuario.controller.js';
import type { AuthService } from '../auth/auth.service.js';
import type { UsuarioService } from './usuario.service.js';

export function createUsuariosRouter(
  service: UsuarioService,
  authService: AuthService,
): Router {
  const router = Router();
  const controller = createUsuarioController(service);

  const optionalAuth = createOptionalAuth(authService);
  const requireAuth = createRequireAuth(authService);
  const requireAdmin = requireRole('ADMIN');

  // Gestión de usuarios por rol: requiere autenticación y rol ADMIN.
  router.get('/', requireAuth, requireAdmin, controller.getByRole);

  // Consulta de usuario por ID.
  router.get('/:id', controller.getById);

  // Registro público; el controller impide crear ADMIN sin autorización.
  router.post('/', optionalAuth, controller.create);

  // Gestión de usuarios: requiere autenticación y rol ADMIN.
  router.patch('/:id', requireAuth, requireAdmin, controller.update);
  router.delete('/:id', requireAuth, requireAdmin, controller.deactivate);

  return router;
}