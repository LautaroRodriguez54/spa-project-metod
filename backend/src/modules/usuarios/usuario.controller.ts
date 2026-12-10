import type { RequestHandler } from 'express';
import { AppError } from '../../errors/app-error.js';
import type { UsuarioService } from './usuario.service.js';
import { parseCreateUsuario, parseUpdateUsuario, parseUsuarioId } from './usuario.validation.js';
import type { Rol } from './usuario.types.js';

interface UsuarioController {
  getById: RequestHandler;
  getByRole: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  deactivate: RequestHandler;
}

export function createUsuarioController(service: UsuarioService): UsuarioController {
  return {
    getById: async (req, res) => {
      const id = parseId(req.params['id']);
      if (req.usuario?.rol !== 'ADMIN' && req.usuario?.id !== id) {
        throw new AppError('No tienes permisos suficientes.', 403);
      }
      res.status(200).json(await service.getById(id));
    },
    create: async (req, res) => {
      const input = parseCreateUsuario(req.body);
      if (input.rol !== 'CLIENTE' && req.usuario?.rol !== 'ADMIN') {
        throw new AppError('No tienes permisos para crear usuarios con este rol.', 403);
      }
      res.status(201).json(await service.create(input));
    },
    getByRole: async (req, res) => {
      const rol = parseRolQuery(req.query['rol']);
      res.status(200).json(await service.getByRole(rol));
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

function parseRolQuery(value: unknown): Rol {
  if (value !== 'TRABAJADOR' && value !== 'CLIENTE' && value !== 'ADMIN') {
    throw new AppError('El rol indicado es inválido.', 400);
  }

  return value;
}
