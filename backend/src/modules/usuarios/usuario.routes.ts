import { Router, type RequestHandler } from 'express';
import { createUsuarioController } from './usuario.controller.js';
import type { UsuarioService } from './usuario.service.js';

export function createUsuariosRouter(service: UsuarioService, authMiddleware?: RequestHandler): Router {
  const router = Router();
  const controller = createUsuarioController(service);
  const auth = authMiddleware ?? ((_req, _res, next) => next());

  router.get('/:id', controller.getById);
  router.post('/', auth, controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.deactivate);
  return router;
}
