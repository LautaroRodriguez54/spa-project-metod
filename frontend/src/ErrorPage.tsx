import './ErrorPage.css'

import type { ErrorCode } from './services/error-routing'

const contenido: Record<ErrorCode, { titulo: string; descripcion: string }> = {
  401: { titulo: 'Necesitás iniciar sesión', descripcion: 'Tu sesión puede haber terminado. Ingresá nuevamente para continuar.' },
  403: { titulo: 'No tenés acceso a esta sección', descripcion: 'Tu cuenta no tiene los permisos necesarios para realizar esta acción.' },
  500: { titulo: 'Algo salió mal', descripcion: 'No pudimos completar la solicitud. Revisá tu conexión e intentá nuevamente.' },
}

export function ErrorPage({ code, onHome, onLogin, onRetry }: { code: ErrorCode; onHome: () => void; onLogin: () => void; onRetry: () => void }) {
  const { titulo, descripcion } = contenido[code]
  return <main className="error-page" id="inicio" aria-labelledby="error-title">
    <div className="error-content">
      <div className="error-illustration" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}image_error/error_${code}.jpg`} alt="" /></div>
      <span className="eyebrow">SENTIRSE BIEN · ERROR {code}</span>
      <h1 id="error-title">{titulo}<em>.</em></h1><p>{descripcion}</p>
      <div className="error-actions">
        {code === 401 && <button className="demo-primary compact" onClick={onLogin}>Iniciar sesión ↗</button>}
        {code === 500 && <button className="demo-primary compact" onClick={onRetry}>Reintentar ↗</button>}
        <button className="demo-outline" onClick={onHome}>Volver al inicio</button>
      </div>
    </div>
  </main>
}
