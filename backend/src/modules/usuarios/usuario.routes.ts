import { Router } from 'express';
import { createUsuarioController } from './usuario.controller.js';
import type { UsuarioService } from './usuario.service.js';

export function createUsuariosRouter(service: UsuarioService): Router {
  const router = Router();
  const controller = createUsuarioController(service);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.deactivate);
  return router;
}
