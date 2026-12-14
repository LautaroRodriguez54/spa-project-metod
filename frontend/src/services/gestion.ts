import { ApiError, type Usuario } from './auth.ts'
import type { Servicio } from './reservas.ts'

export type Turno = { id: number; clienteId: number; trabajadorId: number | null; servicioId: number; fechaHoraInicio: string; fechaHoraFin: string; estado: 'PENDIENTE_ASIGNACION' | 'ASIGNADO' | 'CONFIRMADO' | 'CANCELADO' | 'COMPLETADO'; servicioNombre: string; clienteNombre: string; trabajadorNombre: string | null; motivoCancelacion: string | null }
export type Habilitacion = { trabajadorId: number; servicioId: number }
export type DatosServicio = { nombre: string; descripcion: string; duracion: number; precio: string }

export function createGestionApi(request: typeof fetch = fetch) {
  async function call(path: string, method = 'GET', body?: unknown): Promise<unknown> {
    let response: Response
    try { response = await request(path, { method, credentials: 'same-origin', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }) }
    catch { throw new ApiError('No se pudo conectar con el servidor. Intentá nuevamente.', 0) }
    const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      const error = data && typeof data === 'object' && 'error' in data ? data.error : null
      const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'No se pudo completar la operación.'
      throw new ApiError(message, response.status)
    }
    return data
  }
  async function list<T>(path: string): Promise<T[]> { const result = await call(path); if (!Array.isArray(result)) throw new ApiError('La respuesta del servidor no es válida.', 0); return result as T[] }
  return {
    turnos: () => list<Turno>('/api/turnos'),
    trabajadoresDisponibles: (id: number) => list<number>(`/api/turnos/${id}/trabajadores-disponibles`),
    trabajadores: () => list<Usuario>('/api/usuarios?rol=TRABAJADOR'),
    usuarios: (rol: 'CLIENTE' | 'TRABAJADOR' | 'ADMIN') => list<Usuario>(`/api/usuarios?rol=${rol}`),
    crearUsuario: (datos: { nombre: string; apellido: string; email: string; password: string; rol: 'CLIENTE' | 'TRABAJADOR' }) => call('/api/usuarios', 'POST', datos),
    editarUsuario: (id: number, datos: { nombre: string; apellido: string; email: string }) => call(`/api/usuarios/${id}`, 'PATCH', datos),
    desactivarUsuario: (id: number) => call(`/api/usuarios/${id}`, 'DELETE'),
    servicios: () => list<Servicio>('/api/servicios'),
    habilitaciones: () => list<Habilitacion>('/api/turnos/habilitaciones'),
    actuar: (id: number, accion: 'asignar' | 'confirmar' | 'rechazar' | 'cancelar' | 'completar', datos: Record<string, unknown> = {}) => call(`/api/turnos/${id}/${accion}`, 'POST', datos),
    habilitar: (trabajadorId: number, servicioId: number) => call(`/api/turnos/trabajadores/${trabajadorId}/servicios/${servicioId}`, 'PUT', {}),
    deshabilitar: (trabajadorId: number, servicioId: number) => call(`/api/turnos/trabajadores/${trabajadorId}/servicios/${servicioId}`, 'DELETE'),
    crearServicio: (datos: DatosServicio) => call('/api/servicios', 'POST', datos),
    editarServicio: (id: number, datos: DatosServicio) => call(`/api/servicios/${id}`, 'PATCH', datos),
    desactivarServicio: (id: number) => call(`/api/servicios/${id}`, 'DELETE'),
  }
}
export const gestionApi = createGestionApi()
