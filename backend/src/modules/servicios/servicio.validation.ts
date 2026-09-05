import { AppError } from '../../errors/app-error.js';
import type { ActualizarServicioInput, CrearServicioInput } from './servicio.types.js';

const allowedFields = new Set(['nombre', 'descripcion', 'duracion', 'precio']);

export function parseServicioId(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new AppError('El ID del servicio es inválido.', 400);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2_147_483_647) {
    throw new AppError('El ID del servicio es inválido.', 400);
  }
  return id;
}

export function parseCreateServicio(body: unknown): CrearServicioInput {
  const record = parseBody(body);
  rejectUnknownFields(record);
  return {
    nombre: parseNombre(record.nombre, true),
    ...(Object.hasOwn(record, 'descripcion') ? { descripcion: parseDescripcion(record.descripcion) } : {}),
    duracion: parseDuracion(record.duracion, true),
    precio: parsePrecio(record.precio, true),
  };
}

export function parseUpdateServicio(body: unknown): ActualizarServicioInput {
  const record = parseBody(body);
  rejectUnknownFields(record);
  if (Object.keys(record).length === 0) {
    throw new AppError('Se debe enviar al menos un campo para actualizar.', 400);
  }
  return {
    ...(Object.hasOwn(record, 'nombre') ? { nombre: parseNombre(record.nombre, false) } : {}),
    ...(Object.hasOwn(record, 'descripcion') ? { descripcion: parseDescripcion(record.descripcion) } : {}),
    ...(Object.hasOwn(record, 'duracion') ? { duracion: parseDuracion(record.duracion, false) } : {}),
    ...(Object.hasOwn(record, 'precio') ? { precio: parsePrecio(record.precio, false) } : {}),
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
    if (!allowedFields.has(key)) {
      throw new AppError(`El campo "${key}" no está permitido.`, 400);
    }
  }
}

function parseNombre(value: unknown, required: boolean): string {
  if (value === undefined && required) {
    throw new AppError('El campo "nombre" es obligatorio.', 400);
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError('El campo "nombre" debe ser un texto no vacío.', 400);
  }
  return value.trim();
}

function parseDescripcion(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new AppError('El campo "descripcion" debe ser texto o null.', 400);
  }
  return value.trim();
}

function parseDuracion(value: unknown, required: boolean): number {
  if (value === undefined && required) {
    throw new AppError('El campo "duracion" es obligatorio.', 400);
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > 2_147_483_647) {
    throw new AppError('El campo "duracion" debe ser un entero positivo válido.', 400);
  }
  return value;
}

function parsePrecio(value: unknown, required: boolean): string {
  if (value === undefined && required) {
    throw new AppError('El campo "precio" es obligatorio.', 400);
  }
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value) || value.replace(/[.0]/g, '').length === 0) {
    throw new AppError('El campo "precio" debe ser un decimal positivo expresado como texto.', 400);
  }
  return value;
}
