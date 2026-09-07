import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import type { Rol, UsuarioResponse } from '../modules/usuarios/usuario.types.js';

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioResponse;
    }
  }
}

export function extractSessionToken(req: Request): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(/(?:^|;\s*)session=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : undefined;
}

export function createRequireAuth(authService: AuthService): RequestHandler {
  return async (req, res, next) => {
    const token = extractSessionToken(req);
    if (!token) {
      throw new AppError('No autenticado.', 401);
    }
    const usuario = await authService.authenticate(token);
    req.usuario = usuario;
    res.locals['usuario'] = usuario;
    next();
  };
}

export function createOptionalAuth(authService: AuthService): RequestHandler {
  return async (req, res, next) => {
    const token = extractSessionToken(req);
    if (token) {
      try {
        const usuario = await authService.authenticate(token);
        req.usuario = usuario;
        res.locals['usuario'] = usuario;
      } catch {
        // En endpoints donde la autenticación es opcional, ignoramos errores de token inválido/expirado
      }
    }
    next();
  };
}

export function requireRole(...roles: Rol[]): RequestHandler {
  return (req, _res, next) => {
    const usuario = req.usuario;
    if (!usuario) {
      throw new AppError('No autenticado.', 401);
    }
    if (!roles.includes(usuario.rol)) {
      throw new AppError('No tienes permisos suficientes.', 403);
    }
    next();
  };
}
