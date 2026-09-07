import type { UsuarioResponse } from '../usuarios/usuario.types.js';

export interface LoginInput {
  email: string;
  password: string;
}

export interface SesionRecord {
  id: number;
  usuarioId: number;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface CreateSesionData {
  usuarioId: number;
  tokenHash: string;
  expiresAt: Date;
}

export interface LoginResult {
  usuario: UsuarioResponse;
  token: string;
}
