import { AppError } from '../../errors/app-error.js';
import type { UsuarioRepository } from '../usuarios/usuario.repository.js';
import { toUsuarioResponse } from '../usuarios/usuario.service.js';
import type { UsuarioResponse } from '../usuarios/usuario.types.js';
import { generateSessionToken, hashSessionToken, verifyPassword } from './auth.crypto.js';
import type { SessionRepository } from './auth.repository.js';
import type { LoginInput, LoginResult } from './auth.types.js';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

export class AuthService {
  constructor(
    private readonly usuarioRepository: UsuarioRepository,
    private readonly sessionRepository: SessionRepository,
  ) {}

  async login(input: LoginInput): Promise<LoginResult> {
    const usuario = await this.usuarioRepository.findByEmail(input.email);
    if (usuario === null || !usuario.activo) {
      throw new AppError('Credenciales inválidas.', 401);
    }

    const isPasswordValid = await verifyPassword(input.password, usuario.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Credenciales inválidas.', 401);
    }

    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    await this.sessionRepository.create({
      usuarioId: usuario.id,
      tokenHash,
      expiresAt,
    });

    return {
      usuario: toUsuarioResponse(usuario),
      token,
    };
  }

  async authenticate(token: string): Promise<UsuarioResponse> {
    if (!token) {
      throw new AppError('No autenticado.', 401);
    }

    const tokenHash = hashSessionToken(token);
    const sesion = await this.sessionRepository.findByTokenHash(tokenHash);
    if (sesion === null) {
      throw new AppError('No autenticado.', 401);
    }

    if (sesion.expiresAt.getTime() <= Date.now()) {
      await this.sessionRepository.deleteByTokenHash(tokenHash).catch(() => {});
      throw new AppError('Sesión expirada.', 401);
    }

    const usuario = await this.usuarioRepository.findById(sesion.usuarioId);
    if (usuario === null || !usuario.activo) {
      throw new AppError('Usuario no encontrado o inactivo.', 401);
    }

    return toUsuarioResponse(usuario);
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }
    const tokenHash = hashSessionToken(token);
    await this.sessionRepository.deleteByTokenHash(tokenHash);
  }
}
