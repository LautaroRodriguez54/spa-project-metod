import { AppError } from '../../errors/app-error.js';

// El spa usa hora de Buenos Aires; se consulta la zona explícitamente para fechas calendario.
function fechaLocal(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(fecha);
}

function sumarDias(fecha: string, dias: number): string {
  const valor = new Date(`${fecha}T00:00:00Z`);
  valor.setUTCDate(valor.getUTCDate() + dias);
  return valor.toISOString().slice(0, 10);
}

function mesSiguiente(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

export function validarFechaReserva(inicio: Date, duracionMinutos: number, ahora = new Date()): Date {
  if (!Number.isFinite(inicio.getTime()) || !Number.isInteger(duracionMinutos) || duracionMinutos <= 0) {
    throw new AppError('Fecha o duración inválida.', 400);
  }
  const hoy = fechaLocal(ahora);
  const fecha = fechaLocal(inicio);
  if (fecha < sumarDias(hoy, 7) || fecha > mesSiguiente(hoy)) {
    throw new AppError('La reserva debe ser entre 7 días y un mes calendario.', 400);
  }
  const fin = new Date(inicio.getTime() + duracionMinutos * 60_000);
  const horaLocal = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(inicio);
  const finLocal = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(fin);
  const dia = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short' }).format(inicio);
  if (dia === 'Sun' || fechaLocal(fin) !== fecha || horaLocal < '09:00:00' || finLocal > '17:00:00') {
    throw new AppError('El turno debe estar dentro del horario de lunes a sábado de 9 a 17.', 400);
  }
  return fin;
}

export function puedeCancelarCliente(inicio: Date, ahora = new Date()): boolean {
  return inicio.getTime() - ahora.getTime() >= 24 * 60 * 60 * 1000;
}
