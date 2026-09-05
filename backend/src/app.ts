import express, { type Express } from 'express';
import { errorHandler } from './middlewares/error-handler.js';
import { createServiciosRouter } from './modules/servicios/servicio.routes.js';
import { PrismaServicioRepository } from './modules/servicios/servicio.repository.js';
import { ServicioService } from './modules/servicios/servicio.service.js';

export interface AppDependencies {
  servicioService?: ServicioService;
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();
  const servicioService = dependencies.servicioService ?? new ServicioService(new PrismaServicioRepository());

  app.use(express.json());
  app.get('/', (_req, res) => {
    res.json({ mensaje: 'API de Sentirse Bien funcionando' });
  });
  app.use('/api/servicios', createServiciosRouter(servicioService));
  app.use(errorHandler);

  return app;
}
