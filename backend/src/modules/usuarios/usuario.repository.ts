import { db } from '../../prisma/db.js';
import type { UsuarioRecord } from './usuario.types.js';

export interface UsuarioRepository {
  findById(id: number): Promise<UsuarioRecord | null>;
  findByEmail(email: string): Promise<UsuarioRecord | null>;
  create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord>;
  update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void>;
}

export class PrismaUsuarioRepository implements UsuarioRepository {
  async findById(id: number): Promise<UsuarioRecord | null> {
    return db.orm.public.Usuario.where({ id }).first();
  }

  async findByEmail(email: string): Promise<UsuarioRecord | null> {
    return db.orm.public.Usuario.where({ email }).first();
  }

  async create(data: Omit<UsuarioRecord, 'id' | 'activo'>): Promise<UsuarioRecord> {
    return db.orm.public.Usuario.create(data);
  }

  async update(id: number, data: Partial<Omit<UsuarioRecord, 'id' | 'passwordHash'>>): Promise<void> {
    await db.orm.public.Usuario.where({ id }).update(data);
  }
}
