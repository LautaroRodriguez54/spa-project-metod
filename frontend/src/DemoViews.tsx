import { useState, type FormEvent } from 'react'
import { authApi, ApiError, type Usuario } from './services/auth'
import './DemoViews.css'

type View = 'home' | 'reserva' | 'admin' | 'acceso' | 'mis-turnos' | 'agenda'
type Props = { navigate: (view: View) => void }
export function AccessView({ navigate, onLogin, onError }: Props & { onLogin: (usuario: Usuario) => void; onError: (error: unknown) => boolean }) {
  const [register, setRegister] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(''); setMessage(''); setBusy(true)
    try {
      if (register) {
        await authApi.registrar({ nombre: nombre.trim(), apellido: apellido.trim(), email: email.trim(), password })
        setRegister(false); setPassword(''); setMessage('Cuenta creada. Ya podés iniciar sesión.')
      } else {
        const usuario = await authApi.login(email.trim(), password)
        setPassword(''); onLogin(usuario)
      }
    } catch (err) { if ((err instanceof ApiError && err.status === 401) || !onError(err)) setError(err instanceof Error ? err.message : 'Ocurrió un error. Intentá nuevamente.') }
    finally { setBusy(false) }
  }

  return <main className="access-page" id="inicio"><section className="access-intro"><span className="eyebrow light">TU ESPACIO DE BIENESTAR</span><h1>Un momento<br /><em>para vos.</em></h1><p>Accedé a tu espacio para organizar tus visitas y disfrutar de cada pausa.</p><div className="access-art" aria-hidden="true">✳</div><span className="access-signature">SENTIRSE BIEN · SPA &amp; BIENESTAR</span></section><section className="access-content"><div className="access-card"><span className="eyebrow">HOLA, QUÉ LINDO VERTE</span><h2>{register ? 'Creá tu cuenta' : 'Te damos la bienvenida'}</h2><p>{register ? 'Completá tus datos para comenzar.' : 'Ingresá para acompañarnos en tu próximo momento de calma.'}</p><div className="access-tabs" aria-label="Acceso o registro"><button type="button" disabled={busy} className={!register ? 'is-current' : ''} onClick={() => { setRegister(false); setMessage(''); setError('') }}>Iniciar sesión</button><button type="button" disabled={busy} className={register ? 'is-current' : ''} onClick={() => { setRegister(true); setMessage(''); setError('') }}>Crear cuenta</button></div><form onSubmit={submit}>{register && <div className="form-row"><label>Nombre<input required autoComplete="given-name" placeholder="Tu nombre" value={nombre} onChange={(event) => setNombre(event.target.value)} /></label><label>Apellido<input required autoComplete="family-name" placeholder="Tu apellido" value={apellido} onChange={(event) => setApellido(event.target.value)} /></label></div>}<label>Correo electrónico<input type="email" required placeholder="nombre@ejemplo.com" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Contraseña<input type="password" required minLength={register ? 8 : 1} placeholder={register ? 'Al menos 8 caracteres' : 'Tu contraseña'} autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="demo-primary" type="submit" disabled={busy}>{busy ? 'Procesando…' : register ? 'Crear cuenta' : 'Iniciar sesión'} <span>↗</span></button></form>{message && <div className="form-message" role="status">✓ {message}</div>}{error && <div className="auth-error" role="alert">{error}</div>}<button className="back-link" onClick={() => navigate('home')}>← Volver al inicio</button></div></section></main>
}

