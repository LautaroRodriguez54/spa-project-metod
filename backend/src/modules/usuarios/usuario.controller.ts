import type { RequestHandler } from 'express';
import { AppError } from '../../errors/app-error.js';
import type { UsuarioService } from './usuario.service.js';
import { parseCreateUsuario, parseUpdateUsuario, parseUsuarioId } from './usuario.validation.js';

interface UsuarioController {
  getById: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  deactivate: RequestHandler;
}

export function createUsuarioController(service: UsuarioService): UsuarioController {
  return {
    getById: async (req, res) => res.status(200).json(await service.getById(parseId(req.params['id']))),
    create: async (req, res) => {
      const input = parseCreateUsuario(req.body);
      if (input.rol === 'ADMIN' && req.usuario?.rol !== 'ADMIN') {
        throw new AppError('No tienes permisos para crear usuarios administradores.', 403);
      }
      res.status(201).json(await service.create(input));
    },
    update: async (req, res) => res.status(200).json(
      await service.update(parseId(req.params['id']), parseUpdateUsuario(req.body)),
    ),
    deactivate: async (req, res) => {
      await service.deactivate(parseId(req.params['id']));
      res.status(204).send();
    },
  };
}

function parseId(value: string | string[] | undefined): number {
  return parseUsuarioId(typeof value === 'string' ? value : '');
}
