import type { RequestHandler } from 'express';
import type { ServicioService } from './servicio.service.js';
import { parseCreateServicio, parseServicioId, parseUpdateServicio } from './servicio.validation.js';

interface ServicioController {
  list: RequestHandler;
  getById: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  deactivate: RequestHandler;
}

export function createServicioController(service: ServicioService): ServicioController {
  return {
    list: async (_req, res) => res.status(200).json(await service.listActive()),
    getById: async (req, res) => res.status(200).json(await service.getById(parseId(req.params['id']))),
    create: async (req, res) => res.status(201).json(await service.create(parseCreateServicio(req.body))),
    update: async (req, res) => res.status(200).json(
      await service.update(parseId(req.params['id']), parseUpdateServicio(req.body)),
    ),
    deactivate: async (req, res) => {
      await service.deactivate(parseId(req.params['id']));
      res.status(204).send();
    },
  };
}

function parseId(value: string | string[] | undefined): number {
  return parseServicioId(typeof value === 'string' ? value : '');
}
