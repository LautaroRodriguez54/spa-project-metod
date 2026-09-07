import { Router } from 'express';
import { createRequireAuth } from '../../middlewares/auth.middleware.js';
import { createAuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(service: AuthService): Router {
  const router = Router();
  const controller = createAuthController(service);
  const requireAuth = createRequireAuth(service);

  router.post('/login', controller.login);
  router.get('/me', requireAuth, controller.me);
  router.post('/logout', controller.logout);

  return router;
}
