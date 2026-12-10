export type Rol = 'CLIENTE' | 'TRABAJADOR' | 'ADMIN'
export type Usuario = { id: number; nombre: string; apellido: string; email: string; rol: Rol; activo: boolean }
export type Registro = { nombre: string; apellido: string; email: string; password: string }

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) { super(message); this.name = 'ApiError'; this.status = status }
}

export function createAuthApi(request: typeof fetch = fetch) {
  async function call(path: string, options: RequestInit = {}): Promise<unknown> {
    let response: Response
    try {
      response = await request(path, { ...options, credentials: 'same-origin' })
    } catch {
      throw new ApiError('No se pudo conectar con el servidor. Intentá nuevamente.', 0)
    }
    const data: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const message = typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'object' && data.error !== null && 'message' in data.error && typeof data.error.message === 'string' ? data.error.message : 'Ocurrió un error. Intentá nuevamente.'
      throw new ApiError(message, response.status)
    }
    return data
  }
  const json = (data: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  return {
    async login(email: string, password: string): Promise<Usuario> { return await call('/api/auth/login', json({ email, password })) as Usuario },
    async registrar(data: Registro): Promise<void> { await call('/api/usuarios', json(data)) },
    async sesion(): Promise<Usuario | null> {
      try { return await call('/api/auth/me') as Usuario }
      catch (error) { if (error instanceof ApiError && error.status === 401) return null; throw error }
    },
    async logout(): Promise<void> { await call('/api/auth/logout', { method: 'POST' }) },
  }
}
export const authApi = createAuthApi()
