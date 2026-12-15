import { ApiError } from './auth.ts'

export type ResumenIA = { fuente: 'spa' | 'demo'; cantidad: number; limite: number; ejemplos: boolean; resumen: string; originales: { id: string; texto: string }[] }

export type Opinion = { id: number; turnoId: number; puntuacion: number; comentario: string; visible: boolean; createdAt: string; clienteNombre: string; servicioNombre: string }

export function createOpinionesApi(request: typeof fetch = fetch) {
  async function call(path: string, method = 'GET', body?: unknown): Promise<unknown> {
    let response: Response
    try { response = await request(path, { method, credentials: 'same-origin', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }) }
    catch { throw new ApiError('No se pudo conectar con el servidor.', 0) }
    const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      const error = data && typeof data === 'object' && 'error' in data ? data.error : null
      throw new ApiError(error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'No se pudo completar la solicitud.', response.status)
    }
    return data
  }
  async function lista(path: string): Promise<Opinion[]> { const data = await call(path); if (!Array.isArray(data)) throw new ApiError('La respuesta de opiniones no es válida.', 0); return data as Opinion[] }
  return {
    publicas: () => lista('/api/opiniones'),
    mias: () => lista('/api/opiniones/mias'),
    administracion: () => lista('/api/opiniones/administracion'),
    resumen: async (fuente: 'spa' | 'demo') => await call('/api/opiniones/administracion/resumen', 'POST', { fuente }) as ResumenIA,
    crear: (turnoId: number, puntuacion: number, comentario: string) => call('/api/opiniones', 'POST', { turnoId, puntuacion, comentario }),
    visibilidad: (id: number, visible: boolean) => call(`/api/opiniones/${id}/visibilidad`, 'PATCH', { visible }),
  }
}
export const opinionesApi = createOpinionesApi()
