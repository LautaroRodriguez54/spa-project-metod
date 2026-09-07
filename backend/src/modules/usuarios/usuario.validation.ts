import { AppError } from '../../errors/app-error.js';
import type { ActualizarUsuarioInput, CrearUsuarioInput, Rol } from './usuario.types.js';

const createFields = new Set(['nombre', 'apellido', 'email', 'password', 'rol']);
const updateFields = new Set(['nombre', 'apellido', 'email', 'rol']);
const roles = new Set<Rol>(['CLIENTE', 'TRABAJADOR', 'ADMIN']);

export function parseUsuarioId(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new AppError('El ID del usuario es inválido.', 400);
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2_147_483_647) throw new AppError('El ID del usuario es inválido.', 400);
  return id;
}

export function parseCreateUsuario(body: unknown): CrearUsuarioInput {
  const record = parseBody(body);
  rejectUnknownFields(record, createFields);
  return {
    nombre: parseText(record.nombre, 'nombre', true),
    apellido: parseText(record.apellido, 'apellido', true),
    email: parseEmail(record.email, true),
    password: parsePassword(record.password, true),
    rol: parseRol(record.rol, false),
  };
}

export function parseUpdateUsuario(body: unknown): ActualizarUsuarioInput {
  const record = parseBody(body);
  rejectUnknownFields(record, updateFields);
  if (Object.keys(record).length === 0) {
    throw new AppError('Se debe enviar al menos un campo para actualizar.', 400);
  }
  return {
    ...(Object.hasOwn(record, 'nombre') ? { nombre: parseText(record.nombre, 'nombre', false) } : {}),
    ...(Object.hasOwn(record, 'apellido') ? { apellido: parseText(record.apellido, 'apellido', false) } : {}),
    ...(Object.hasOwn(record, 'email') ? { email: parseEmail(record.email, false) } : {}),
    ...(Object.hasOwn(record, 'rol') ? { rol: parseRol(record.rol, false) } : {}),
  };
}

function parseBody(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError('El cuerpo de la solicitud debe ser un objeto JSON.', 400);
  }
  return value as Record<string, unknown>;
}

function rejectUnknownFields(record: Record<string, unknown>, allowedFields: Set<string>): void {
  for (const key of Object.keys(record)) {
    if (!allowedFields.has(key)) throw new AppError(`El campo "${key}" no está permitido.`, 400);
  }
}

function parseText(value: unknown, field: string, required: boolean): string {
  if (value === undefined && required) throw new AppError(`El campo "${field}" es obligatorio.`, 400);
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(`El campo "${field}" debe ser un texto no vacío.`, 400);
  }
  return value.trim();
}

function parseEmail(value: unknown, required: boolean): string {
  if (value === undefined && required) throw new AppError('El campo "email" es obligatorio.', 400);
  if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw new AppError('El campo "email" debe ser un email válido.', 400);
  }
  return value.trim().toLowerCase();
}

function parsePassword(value: unknown, required: boolean): string {
  if (value === undefined && required) throw new AppError('El campo "password" es obligatorio.', 400);
  if (typeof value !== 'string' || value.length < 8) {
    throw new AppError('El campo "password" debe tener al menos 8 caracteres.', 400);
  }
  return value;
}

function parseRol(value: unknown, required: boolean): Rol {
  if (value === undefined && !required) return 'CLIENTE';
  if (value === undefined && required) throw new AppError('El campo "rol" es obligatorio.', 400);
  if (typeof value !== 'string' || !roles.has(value as Rol)) {
    throw new AppError('El campo "rol" es inválido.', 400);
  }
  return value as Rol;
}
