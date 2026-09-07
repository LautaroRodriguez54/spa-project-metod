import { AppError } from '../../errors/app-error.js';
import type { LoginInput } from './auth.types.js';

const loginFields = new Set(['email', 'password']);

export function parseLoginInput(body: unknown): LoginInput {
  const record = parseBody(body);
  rejectUnknownFields(record);
  return {
    email: parseEmail(record.email),
    password: parsePassword(record.password),
  };
}

function parseBody(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError('El cuerpo de la solicitud debe ser un objeto JSON.', 400);
  }
  return value as Record<string, unknown>;
}

function rejectUnknownFields(record: Record<string, unknown>): void {
  for (const key of Object.keys(record)) {
    if (!loginFields.has(key)) {
      throw new AppError(`El campo "${key}" no está permitido.`, 400);
    }
  }
}

function parseEmail(value: unknown): string {
  if (value === undefined) throw new AppError('El campo "email" es obligatorio.', 400);
  if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw new AppError('El campo "email" debe ser un email válido.', 400);
  }
  return value.trim().toLowerCase();
}

function parsePassword(value: unknown): string {
  if (value === undefined) throw new AppError('El campo "password" es obligatorio.', 400);
  if (typeof value !== 'string' || value.length === 0) {
    throw new AppError('El campo "password" debe ser un texto no vacío.', 400);
  }
  return value;
}
