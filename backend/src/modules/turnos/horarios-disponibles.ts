import { Temporal } from '@js-temporal/polyfill';
import { AppError } from '../../errors/app-error.js';
import { hayCapacidad, type TrabajadorHabilitado, type TurnoCapacidad } from './disponibilidad.js';
import { validarFechaReserva } from './reglas-fecha.js';

export interface HorarioDisponible { hora: string; inicio: string }

export function calcularHorarios(fecha: string, servicioId: number, duracion: number, turnos: readonly TurnoCapacidad[], trabajadores: readonly TrabajadorHabilitado[], ahora = new Date()): HorarioDisponible[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new AppError('La fecha debe tener formato AAAA-MM-DD.', 400);
  let dia: Temporal.PlainDate;
  try { dia = Temporal.PlainDate.from(fecha); } catch { throw new AppError('La fecha es inválida.', 400); }
  if (!Number.isInteger(duracion) || duracion <= 0) throw new AppError('Duración del servicio inválida.', 400);
  if (dia.dayOfWeek === 7) return [];
  const salida: HorarioDisponible[] = [];
  for (let minutos = 9 * 60; minutos + duracion <= 17 * 60; minutos += 15) {
    const hora = Math.floor(minutos / 60);
    const minuto = minutos % 60;
    const local = Temporal.ZonedDateTime.from({ timeZone: 'America/Argentina/Buenos_Aires', year: dia.year, month: dia.month, day: dia.day, hour: hora, minute: minuto });
    const inicio = new Date(Number(local.epochMilliseconds));
    let fin: Date;
    try { fin = validarFechaReserva(inicio, duracion, ahora); } catch (error) { if (error instanceof AppError && error.statusCode === 400) continue; throw error; }
    if (hayCapacidad([...turnos, { inicio: inicio.getTime(), fin: fin.getTime(), servicioId, trabajadorId: null }], trabajadores)) {
      salida.push({ hora: `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`, inicio: inicio.toISOString() });
    }
  }
  return salida;
}
