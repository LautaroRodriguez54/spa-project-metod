import { Router } from 'express';
import { createServicioController } from './servicio.controller.js';
import type { ServicioService } from './servicio.service.js';

export function createServiciosRouter(service: ServicioService): Router {
  const router = Router();
  const controller = createServicioController(service);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.deactivate);
  return router;
}
