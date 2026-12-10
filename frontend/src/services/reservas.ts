import { ApiError } from './auth.ts'

export type Servicio = { id: number; nombre: string; descripcion: string | null; duracion: number; precio: string; activo: boolean }
export type Horario = { hora: string; inicio: string }
export type Reserva = { id: number; estado: string; fechaHoraInicio: string }

export function createReservasApi(request: typeof fetch = fetch) {
  async function call(path: string, options: RequestInit = {}): Promise<unknown> {
    let response: Response
    try { response = await request(path, { ...options, credentials: 'same-origin' }) }
    catch { throw new ApiError('No se pudo conectar con el servidor. Intentá nuevamente.', 0) }
    const data: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const message = typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'object' && data.error !== null && 'message' in data.error && typeof data.error.message === 'string' ? data.error.message : 'Ocurrió un error. Intentá nuevamente.'
      throw new ApiError(message, response.status)
    }
    return data
  }
  return {
    async servicios(): Promise<Servicio[]> { const value = await call('/api/servicios'); if (!Array.isArray(value)) throw new ApiError('La respuesta de servicios no es válida.', 0); return value as Servicio[] },
    async disponibilidad(servicioId: number, fecha: string): Promise<Horario[]> {
      const params = new URLSearchParams({ servicioId: String(servicioId), fecha })
      const value = await call(`/api/turnos/disponibilidad?${params}`)
      if (!value || typeof value !== 'object' || !('horarios' in value) || !Array.isArray(value.horarios)) throw new ApiError('La respuesta de horarios no es válida.', 0)
      return value.horarios as Horario[]
    },
    async reservar(servicioId: number, inicio: string): Promise<Reserva> {
      // La API requiere precisión de segundos, sin milisegundos.
      const fechaHoraInicio = inicio.replace(/\.000Z$/, 'Z')
      return await call('/api/turnos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servicioId, fechaHoraInicio }) }) as Reserva
    },
  }
}
export const reservasApi = createReservasApi()
