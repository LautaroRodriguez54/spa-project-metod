import { ApiError } from './auth.ts'

export type ErrorCode = 401 | 403 | 500

export function errorFromPath(path: string): ErrorCode | null {
  const match = path.match(/^\/error\/(401|403|500)\/?$/)
  return match ? Number(match[1]) as ErrorCode : null
}

export function errorPageFor(error: unknown): ErrorCode | null {
  if (!(error instanceof ApiError)) return null
  if (error.status === 401 || error.status === 403) return error.status
  return error.status === 0 || error.status >= 500 ? 500 : null
}
