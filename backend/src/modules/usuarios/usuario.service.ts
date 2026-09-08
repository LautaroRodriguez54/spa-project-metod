import { AppError } from '../../errors/app-error.js';
import { hashPassword } from '../auth/auth.crypto.js';
import type {
  ActualizarUsuarioInput,
  CrearUsuarioInput,
  Rol,
  UsuarioRecord,
  UsuarioResponse,
} from './usuario.types.js';
import type { UsuarioRepository } from './usuario.repository.js';

export class UsuarioService {
  constructor(private readonly repository: UsuarioRepository) {}

  async getById(id: number): Promise<UsuarioResponse> {
    return toResponse(await this.requireUsuario(id));
  }

  async getByRole(rol: Rol): Promise<UsuarioResponse[]> {
    const usuarios = await this.repository.findByRole(rol);
    return usuarios.map(toUsuarioResponse);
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

export function toUsuarioResponse(usuario: UsuarioRecord): UsuarioResponse {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    email: usuario.email,
    rol: usuario.rol,
    activo: usuario.activo,
  };
}

const toResponse = toUsuarioResponse;
