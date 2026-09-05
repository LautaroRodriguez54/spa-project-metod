import { AppError } from '../../errors/app-error.js';
import type { ActualizarServicioInput, CrearServicioInput, ServicioRecord, ServicioResponse } from './servicio.types.js';
import type { ServicioRepository } from './servicio.repository.js';

export class ServicioService {
  constructor(private readonly repository: ServicioRepository) {}

  async listActive(): Promise<ServicioResponse[]> {
    return (await this.repository.listActive()).map(toResponse);
  }

  async getById(id: number): Promise<ServicioResponse> {
    return toResponse(await this.requireServicio(id));
  }

  async create(input: CrearServicioInput): Promise<ServicioResponse> {
    const servicio = await this.repository.create({
      nombre: input.nombre,
      descripcion: input.descripcion ?? null,
      duracionMinutos: input.duracion,
      precio: input.precio,
    });
    return toResponse(servicio);
  }

  async update(id: number, input: ActualizarServicioInput): Promise<ServicioResponse> {
    await this.requireServicio(id);
    await this.repository.update(id, {
      ...(input.nombre === undefined ? {} : { nombre: input.nombre }),
      ...(input.descripcion === undefined ? {} : { descripcion: input.descripcion }),
      ...(input.duracion === undefined ? {} : { duracionMinutos: input.duracion }),
      ...(input.precio === undefined ? {} : { precio: input.precio }),
    });
    return this.getById(id);
  }

  async deactivate(id: number): Promise<void> {
    await this.requireServicio(id);
    await this.repository.update(id, { activo: false });
  }

  private async requireServicio(id: number): Promise<ServicioRecord> {
    const servicio = await this.repository.findById(id);
    if (servicio === null) {
      throw new AppError('Servicio no encontrado.', 404);
    }
    return servicio;
  }
}

function toResponse(servicio: ServicioRecord): ServicioResponse {
  return {
    id: servicio.id,
    nombre: servicio.nombre,
    descripcion: servicio.descripcion,
    duracion: servicio.duracionMinutos,
    precio: servicio.precio,
    activo: servicio.activo,
  };
}
