import express, { type Express } from 'express';
import { errorHandler } from './middlewares/error-handler.js';
import { PrismaSessionRepository, type SessionRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { PrismaServicioRepository } from './modules/servicios/servicio.repository.js';
import { createServiciosRouter } from './modules/servicios/servicio.routes.js';
import { ServicioService } from './modules/servicios/servicio.service.js';
import { PrismaUsuarioRepository, type UsuarioRepository } from './modules/usuarios/usuario.repository.js';
import { createUsuariosRouter } from './modules/usuarios/usuario.routes.js';
import { UsuarioService } from './modules/usuarios/usuario.service.js';
import { PostgresTurnoRepository, type TurnoRepository } from './modules/turnos/turno.repository.js';
import { createTurnosRouter } from './modules/turnos/turno.routes.js';
import { createOpinionesRouter, PostgresOpinionRepository, type OpinionRepository } from './modules/opiniones/opinion.routes.js';

export interface AppDependencies {
  servicioService?: ServicioService;
  usuarioService?: UsuarioService;
  usuarioRepository?: UsuarioRepository;
  sessionRepository?: SessionRepository;
  authService?: AuthService;
  turnoRepository?: TurnoRepository;
  opinionRepository?: OpinionRepository;
  extraRoutes?: (app: Express) => void;
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();

  const usuarioRepository = dependencies.usuarioRepository ?? new PrismaUsuarioRepository();
  const sessionRepository = dependencies.sessionRepository ?? new PrismaSessionRepository();
  const authService = dependencies.authService ?? new AuthService(usuarioRepository, sessionRepository);
  const servicioService = dependencies.servicioService ?? new ServicioService(new PrismaServicioRepository());
  const usuarioService = dependencies.usuarioService ?? new UsuarioService(usuarioRepository);

  app.use(express.json());

  app.get('/', (_req, res) => {
    res.json({ mensaje: 'API de Sentirse Bien funcionando' });
  });

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/servicios', createServiciosRouter(servicioService, authService));
  app.use('/api/usuarios', createUsuariosRouter(usuarioService, authService));
  app.use('/api/turnos', createTurnosRouter(dependencies.turnoRepository ?? new PostgresTurnoRepository(), authService));
  app.use('/api/opiniones', createOpinionesRouter(dependencies.opinionRepository ?? new PostgresOpinionRepository(), authService));

  if (dependencies.extraRoutes) {
    dependencies.extraRoutes(app);
  }

  app.use(errorHandler);

  return app;
}
