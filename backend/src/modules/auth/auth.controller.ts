import type { CookieOptions, RequestHandler } from 'express';
import { extractSessionToken } from '../../middlewares/auth.middleware.js';
import type { AuthService } from './auth.service.js';
import { parseLoginInput } from './auth.validation.js';

const COOKIE_NAME = 'session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SEVEN_DAYS_MS,
    secure: process.env['NODE_ENV'] === 'production',
  };
}

function getClearCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env['NODE_ENV'] === 'production',
  };
}

export interface AuthController {
  login: RequestHandler;
  me: RequestHandler;
  logout: RequestHandler;
}

export function createAuthController(service: AuthService): AuthController {
  return {
    login: async (req, res) => {
      const input = parseLoginInput(req.body);
      const result = await service.login(input);
      res.cookie(COOKIE_NAME, result.token, getSessionCookieOptions());
      res.status(200).json(result.usuario);
    },
    me: async (req, res) => {
      res.status(200).json(req.usuario);
    },
    logout: async (req, res) => {
      const token = extractSessionToken(req);
      await service.logout(token);
      res.clearCookie(COOKIE_NAME, getClearCookieOptions());
      res.status(200).json({ mensaje: 'Sesión cerrada exitosamente.' });
    },
  };
}
