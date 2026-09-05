import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { AppError } from '../../errors/app-error.js';
import type { ActualizarUsuarioInput, CrearUsuarioInput, UsuarioRecord, UsuarioResponse } from './usuario.types.js';
import type { UsuarioRepository } from './usuario.repository.js';

const scryptAsync = promisify(scrypt);

export class UsuarioService {
  constructor(private readonly repository: UsuarioRepository) {}

  async getById(id: number): Promise<UsuarioResponse> {
    return toResponse(await this.requireUsuario(id));
  }

  async create(input: CrearUsuarioInput): Promise<UsuarioResponse> {
    await this.assertEmailAvailable(input.email);
    const usuario = await this.repository.create({
      nombre: input.nombre,
      apellido: input.apellido,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      rol: input.rol,
    });
    return toResponse(usuario);
  }

  async update(id: number, input: ActualizarUsuarioInput): Promise<UsuarioResponse> {
    await this.requireUsuario(id);
    if (input.email !== undefined) {
      await this.assertEmailAvailable(input.email, id);
    }
    await this.repository.update(id, input);
    return this.getById(id);
  }

  async deactivate(id: number): Promise<void> {
    await this.requireUsuario(id);
    await this.repository.update(id, { activo: false });
  }

  private async requireUsuario(id: number): Promise<UsuarioRecord> {
    const usuario = await this.repository.findById(id);
    if (usuario === null) throw new AppError('Usuario no encontrado.', 404);
    return usuario;
  }

  private async assertEmailAvailable(email: string, currentId?: number): Promise<void> {
    const usuario = await this.repository.findByEmail(email);
    if (usuario !== null && usuario.id !== currentId) {
      throw new AppError('El email ya está registrado.', 409);
    }
  }
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, 64) as Buffer;
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

function toResponse(usuario: UsuarioRecord): UsuarioResponse {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    email: usuario.email,
    rol: usuario.rol,
    activo: usuario.activo,
  };
}
