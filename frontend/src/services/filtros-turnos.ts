import type { Turno } from './gestion.ts'

export type FiltroTurnos = 'todos' | 'proximos' | 'historial' | Turno['estado']

export function filtrarTurnos(turnos: readonly Turno[], filtro: FiltroTurnos, consulta: string, ahora: number): Turno[] {
  const texto = consulta.trim().toLocaleLowerCase('es-AR')
  return turnos.filter((turno) => {
    const activo = ['PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO'].includes(turno.estado)
    const proximo = activo && new Date(turno.fechaHoraInicio).getTime() > ahora
    if (filtro === 'proximos' && !proximo) return false
    if (filtro === 'historial' && proximo) return false
    if (filtro !== 'todos' && filtro !== 'proximos' && filtro !== 'historial' && turno.estado !== filtro) return false
    return !texto || `${turno.clienteNombre} ${turno.servicioNombre} ${turno.trabajadorNombre ?? ''}`.toLocaleLowerCase('es-AR').includes(texto)
  })
}

export function clientePuedeCancelar(turno: Turno, ahora: number): boolean {
  return ['PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO'].includes(turno.estado) && new Date(turno.fechaHoraInicio).getTime() - ahora >= 24 * 60 * 60 * 1000
}
