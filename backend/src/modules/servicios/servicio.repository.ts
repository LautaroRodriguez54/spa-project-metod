import { db } from '../../prisma/db.js';
import type { ServicioRecord } from './servicio.types.js';

export interface ServicioRepository {
  listActive(): Promise<ServicioRecord[]>;
  findById(id: number): Promise<ServicioRecord | null>;
  create(data: Omit<ServicioRecord, 'id' | 'activo'>): Promise<ServicioRecord>;
  update(id: number, data: Partial<Omit<ServicioRecord, 'id'>>): Promise<void>;
}

export class PrismaServicioRepository implements ServicioRepository {
  async listActive(): Promise<ServicioRecord[]> {
    return db.orm.public.Servicio
      .where({ activo: true })
      .orderBy([(servicio) => servicio.nombre.asc(), (servicio) => servicio.id.asc()])
      .all();
  }

  async findById(id: number): Promise<ServicioRecord | null> {
    return db.orm.public.Servicio.where({ id }).first();
  }

  async create(data: Omit<ServicioRecord, 'id' | 'activo'>): Promise<ServicioRecord> {
    return db.orm.public.Servicio.create(data);
  }

  async update(id: number, data: Partial<Omit<ServicioRecord, 'id'>>): Promise<void> {
    await db.orm.public.Servicio.where({ id }).update(data);
  }
}
