import express, { type Express } from 'express';
import { errorHandler } from './middlewares/error-handler.js';
import { createServiciosRouter } from './modules/servicios/servicio.routes.js';
import { PrismaServicioRepository } from './modules/servicios/servicio.repository.js';
import { ServicioService } from './modules/servicios/servicio.service.js';
import { createUsuariosRouter } from './modules/usuarios/usuario.routes.js';
import { PrismaUsuarioRepository } from './modules/usuarios/usuario.repository.js';
import { UsuarioService } from './modules/usuarios/usuario.service.js';

export interface AppDependencies {
  servicioService?: ServicioService;
  usuarioService?: UsuarioService;
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();
  const servicioService = dependencies.servicioService ?? new ServicioService(new PrismaServicioRepository());
  const usuarioService = dependencies.usuarioService ?? new UsuarioService(new PrismaUsuarioRepository());

  app.use(express.json());
  app.get('/', (_req, res) => {
    res.json({ mensaje: 'API de Sentirse Bien funcionando' });
  });
  app.use('/api/servicios', createServiciosRouter(servicioService));
  app.use('/api/usuarios', createUsuariosRouter(usuarioService));
  app.use(errorHandler);

  return app;
}
