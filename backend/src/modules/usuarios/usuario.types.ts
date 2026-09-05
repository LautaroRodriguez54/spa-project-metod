export type Rol = 'CLIENTE' | 'TRABAJADOR' | 'ADMIN';

export interface UsuarioRecord {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  passwordHash: string;
  rol: Rol;
  activo: boolean;
}

export interface UsuarioResponse {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  rol: Rol;
  activo: boolean;
}

export interface CrearUsuarioInput {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
  rol: Rol;
}

export interface ActualizarUsuarioInput {
  nombre?: string;
  apellido?: string;
  email?: string;
  rol?: Rol;
}
