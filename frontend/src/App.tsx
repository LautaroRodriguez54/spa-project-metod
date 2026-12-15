import { useCallback, useEffect, useState } from 'react'
import { AccessView } from './DemoViews'
import { GestionViews } from './GestionViews'
import { authApi, ApiError, type Usuario } from './services/auth'
import { reservasApi, type Horario } from './services/reservas'
import { ErrorPage } from './ErrorPage'
import { OpinionesHome } from './Opiniones'
import { errorFromPath, errorPageFor, type ErrorCode } from './services/error-routing'
import './App.css'

type Service = { id: number; name: string; detail: string; duration: number; price: number; symbol: string }
const money = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
const displayDate = (value: string) => value ? new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z')) : 'Elegí una fecha'
function localDate(offset: number) {
  const current = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(current)
  const date = new Date(parts + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date
}
const isoDate = (date: Date) => date.toISOString().slice(0, 10)

function App() {
  const [view, setView] = useState<'home' | 'reserva' | 'admin' | 'acceso' | 'mis-turnos' | 'agenda'>('home')
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [errorPage, setErrorPage] = useState<ErrorCode | null>(() => errorFromPath(window.location.pathname))
  const showApiError = useCallback((error: unknown): boolean => {
    const code = errorPageFor(error)
    if (!code) return false
    if (code === 401) setUsuario(null)
    if (window.location.pathname !== `/error/${code}`) window.history.pushState(null, '', `/error/${code}`)
    setErrorPage(code)
    window.scrollTo(0, 0)
    return true
  }, [])
  useEffect(() => {
    const onPopState = () => setErrorPage(errorFromPath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  function leaveError(next: 'home' | 'acceso') {
    window.history.pushState(null, '', '/')
    setErrorPage(null); setView(next); window.scrollTo(0, 0)
  }
  const [sessionLoading, setSessionLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [services, setServices] = useState<Service[]>([])
  const [servicesLoading, setServicesLoading] = useState(true)
  const [servicesError, setServicesError] = useState('')
  const [servicesVersion, setServicesVersion] = useState(0)
  const [selected, setSelected] = useState<Service | null>(null)
  const [dayOffset, setDayOffset] = useState(7)
  const [date, setDate] = useState('')
  const [time, setTime] = useState<Horario | null>(null)
  const [horarios, setHorarios] = useState<Horario[]>([])
  const [horariosLoading, setHorariosLoading] = useState(false)
  const [horariosError, setHorariosError] = useState('')
  const [availabilityVersion, setAvailabilityVersion] = useState(0)
  const [reserving, setReserving] = useState(false)
  const [reservationError, setReservationError] = useState('')
  const [returnAfterLogin, setReturnAfterLogin] = useState<'home' | 'reserva'>('home')
  const [success, setSuccess] = useState(false)
  const today = localDate(0)
  const limit = new Date(today)
  const originalDay = limit.getUTCDate()
  limit.setUTCDate(1)
  limit.setUTCMonth(limit.getUTCMonth() + 1)
  const lastDay = new Date(Date.UTC(limit.getUTCFullYear(), limit.getUTCMonth() + 1, 0)).getUTCDate()
  limit.setUTCDate(Math.min(originalDay, lastDay))
  const days = Array.from({ length: 6 }, (_, i) => localDate(dayOffset + i))


  useEffect(() => {
    let active = true
    authApi.sesion().then((result) => { if (active) setUsuario(result) }).catch((error: unknown) => { if (active && !showApiError(error)) setSessionError('No se pudo comprobar la sesión. Revisá la conexión con el servidor.') }).finally(() => { if (active) setSessionLoading(false) })
    return () => { active = false }
  }, [showApiError])

  useEffect(() => {
    let active = true
    reservasApi.servicios().then((results) => {
      if (!active) return
      const symbols = ['✳', '✧', '❋']
      const mapped = results.map((s, i) => ({ id: s.id, name: s.nombre, detail: s.descripcion ?? '', duration: s.duracion, price: Number(s.precio), symbol: symbols[i % symbols.length]! }))
      setServices(mapped); setSelected((previous) => mapped.find((s) => s.id === previous?.id) ?? mapped[0] ?? null); setServicesError('')
    }).catch((error: unknown) => { if (active && !showApiError(error)) setServicesError(error instanceof Error ? error.message : 'No se pudieron cargar los servicios.') }).finally(() => { if (active) setServicesLoading(false) })
    return () => { active = false }
  }, [servicesVersion, showApiError])

  useEffect(() => {
    if (!selected || !date) return
    let active = true
    reservasApi.disponibilidad(selected.id, date).then((result) => { if (active) { setHorarios(result); setHorariosError('') } }).catch((error: unknown) => { if (active && !showApiError(error)) setHorariosError(error instanceof Error ? error.message : 'No se pudieron cargar los horarios.') }).finally(() => { if (active) setHorariosLoading(false) })
    return () => { active = false }
  }, [selected, date, availabilityVersion, showApiError])

  async function logout() {
    setLoggingOut(true); setSessionError('')
    try { await authApi.logout(); setUsuario(null); setView('home') }
    catch (error) { if (!showApiError(error)) setSessionError('No se pudo cerrar la sesión. Revisá la conexión e intentá nuevamente.') }
    finally { setLoggingOut(false) }
  }

  async function reserve() {
    if (!selected || !time || !usuario || usuario.rol !== 'CLIENTE' || reserving) return
    setReserving(true); setReservationError('')
    try { await reservasApi.reservar(selected.id, time.inicio); setSuccess(true) }
    catch (error) {
      if (!showApiError(error)) setReservationError(error instanceof Error ? error.message : 'No se pudo crear la reserva.')
      if (error instanceof ApiError && error.status === 409) { setTime(null); setHorariosLoading(true); setAvailabilityVersion((value) => value + 1) }
    } finally { setReserving(false) }
  }

  if (errorPage) return <ErrorPage code={errorPage} onHome={() => leaveError('home')} onLogin={() => leaveError('acceso')} onRetry={() => window.location.assign('/')} />

  return (
    <div className="app-shell">
      <a className="skip-link" href="#inicio">Saltar al contenido</a>
      <div className="demo-banner">✦ &nbsp; Tu espacio de bienestar <span>·</span> Turnos y gestión conectados</div>
      {sessionError && <div className="session-error" role="alert">{sessionError}</div>}
      <header className="header">
        <a className="brand" href="#inicio" onClick={() => setView('home')} aria-label="Sentirse Bien, inicio">
          <span className="brand-mark">✳</span><span><strong>sentirse bien</strong><small>SPA &amp; BIENESTAR</small></span>
        </a>
        <nav className="nav" aria-label="Navegación principal">
          <button className={view === 'home' ? 'nav-active' : ''} onClick={() => setView('home')}>Inicio</button>
          <button className={view === 'reserva' ? 'nav-active' : ''} onClick={() => setView('reserva')}>Reservar turno</button>
          {usuario?.rol === 'CLIENTE' && <button className={view === 'mis-turnos' ? 'nav-active' : ''} onClick={() => setView('mis-turnos')}>Mis turnos</button>}
          {usuario?.rol === 'TRABAJADOR' && <button className={view === 'agenda' ? 'nav-active' : ''} onClick={() => setView('agenda')}>Mi agenda</button>}
          {usuario?.rol === 'ADMIN' && <button className={view === 'admin' ? 'nav-active' : ''} onClick={() => setView('admin')}>Administración</button>}
        </nav>
        <div className="header-right">{sessionLoading ? <span>Comprobando sesión…</span> : usuario ? <><span>Hola, {usuario.nombre}</span><button className="account-button" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Cerrando…' : 'Cerrar sesión'}</button></> : <button className="account-button" onClick={() => setView('acceso')}>Mi cuenta ↗</button>}</div>
      </header>

      {view === 'home' ? (
        <main id="inicio" className="home-page">
          <section className="home-hero">
            <div className="home-hero-copy">
              <span className="eyebrow">BIENVENIDA A TU ESPACIO DE CALMA</span>
              <h1>Sentirse <em>bien</em><br />empieza acá.</h1>
              <p>Un lugar para bajar el ritmo, respirar profundo y regalarte el tiempo que merecés.</p>
              <button className="home-button" onClick={() => { setView('reserva'); window.scrollTo(0, 0) }}>Reservá tu momento <span>↗</span></button>
              <span className="home-hero-foot">SPA &amp; BIENESTAR &nbsp; · &nbsp; UN ESPACIO PARA VOS</span>
            </div>
            <div className="home-visual" aria-hidden="true">
              <div className="home-visual-sun" /><div className="home-visual-arch" />
              <div className="home-leaf home-leaf-one" /><div className="home-leaf home-leaf-two" /><div className="home-leaf home-leaf-three" />
              <div className="home-visual-badge"><span>✳</span> TU PAUSA<br />TE ESPERA</div>
            </div>
          </section>
          <div className="home-ribbon"><span>✳ &nbsp; PAUSA</span><span>✳ &nbsp; EQUILIBRIO</span><span>✳ &nbsp; BIENESTAR</span><span>✳ &nbsp; CONEXIÓN</span></div>
          <section className="home-welcome">
            <div className="home-welcome-art" aria-hidden="true"><span>✳</span><p>un momento<br /><em>para vos.</em></p></div>
            <div className="home-welcome-copy"><span className="eyebrow">UN LUGAR PARA RECONECTAR</span><h2>Una pausa que<br /><em>se siente bien.</em></h2><p>Entre el movimiento de todos los días, creamos un espacio donde podés frenar y disfrutar del presente.</p><p>Experiencias pensadas para acompañarte, con atención cálida y el tiempo que necesitás.</p><button className="home-text-link" onClick={() => { setView('reserva'); window.scrollTo(0, 0) }}>Descubrí nuestras experiencias <span>↗</span></button></div>
          </section>
          <section className="home-experiences"><div className="home-section-heading"><div><span className="eyebrow">ELEGÍ TU MOMENTO</span><h2>Bienestar a tu <em>manera.</em></h2></div><p>Pequeños rituales para volver a vos.</p></div>{servicesLoading ? <p role="status">Cargando experiencias…</p> : servicesError ? <div className="auth-error" role="alert">{servicesError} <button onClick={() => { setServicesLoading(true); setServicesVersion((v) => v + 1) }}>Reintentar</button></div> : services.length === 0 ? <p>Por el momento no hay experiencias disponibles.</p> : <div className="home-experience-grid">{services.map((service) => <article className="home-experience-card" key={service.id}><div className="home-experience-art" aria-hidden="true">{service.symbol}</div><div className="home-experience-copy"><span className="eyebrow">EXPERIENCIA DE BIENESTAR</span><h3>{service.name}</h3><p>{service.detail}</p><button onClick={() => { setSelected(service); setDate(''); setTime(null); setSuccess(false); setReservationError(''); setView('reserva'); window.scrollTo(0, 0) }}>Conocer experiencia <span>↗</span></button></div></article>)}</div>}</section>
          <OpinionesHome />
          <section className="home-faq" id="preguntas" aria-labelledby="faq-title"><div><span className="eyebrow">ESTAMOS PARA ACOMPAÑARTE</span><h2 id="faq-title">Preguntas <em>frecuentes.</em></h2><p>Queremos que disfrutes tu experiencia con tranquilidad.</p></div><div className="faq-list"><details className="faq-item"><summary>¿Con cuánta anticipación puedo reservar?</summary><p>Podés solicitar un turno desde siete días de anticipación hasta un mes calendario.</p></details><details className="faq-item"><summary>¿Cuáles son los horarios de atención?</summary><p>Atendemos de lunes a sábado, de 9:00 a 17:00, en horario de Argentina.</p></details><details className="faq-item"><summary>¿Puedo cancelar mi turno?</summary><p>Sí. Podés cancelarlo desde Mis turnos hasta 24 horas antes del inicio.</p></details><details className="faq-item"><summary>¿Cuándo se confirma mi reserva?</summary><p>Después de solicitarla, el equipo asigna un profesional y este confirma el turno. Podés consultar su estado en Mis turnos.</p></details></div></section>
          <section className="home-cta"><span className="eyebrow light">TU BIENESTAR, TU TIEMPO</span><h2>Hacé espacio<br /><em>para vos.</em></h2><p>Tu próximo momento de calma te está esperando.</p><button className="home-button home-button-light" onClick={() => { setView('reserva'); window.scrollTo(0, 0) }}>Reservar una experiencia <span>↗</span></button><span className="home-cta-spark" aria-hidden="true">✳</span></section>
        </main>
      ) : view === 'reserva' ? (
        <main id="inicio">
          <section className="hero">
            <div className="hero-copy"><span className="eyebrow light">UN ESPACIO PARA VOS <span>✦</span></span><h1>Tu momento de<br /><em>sentirte bien.</em></h1><p>Un respiro en tu rutina, un tiempo para reconectar con vos. Elegí tu experiencia y dejá el resto en nuestras manos.</p><a className="hero-link" href="#reserva">Encontrá tu momento <span>↗</span></a></div>
            <div className="hero-art" aria-hidden="true"><div className="sun" /><div className="leaf leaf-a" /><div className="leaf leaf-b" /><div className="leaf leaf-c" /><div className="leaf leaf-d" /><div className="hero-art-label">PAUSA · CALMA · BIENESTAR</div></div>
            <span className="hero-index">01 / 03</span>
          </section>
          <section className="booking-section" id="reserva">
            <div className="section-intro"><div><span className="eyebrow">TU MOMENTO EMPIEZA ACÁ</span><h2>Reservá una pausa <em>para vos</em></h2><p>Elegí el tratamiento que necesitás y encontrá el momento ideal.</p></div><div className="info-note"><span>◷</span><div><strong>Con tiempo para planear</strong><small>Reservas de 7 días a 1 mes de anticipación.</small></div></div></div>
            {servicesLoading ? <p role="status">Cargando servicios…</p> : servicesError ? <div className="auth-error" role="alert">{servicesError} <button onClick={() => { setServicesLoading(true); setServicesVersion((v) => v + 1) }}>Reintentar</button></div> : !selected ? <p>No hay servicios disponibles por el momento.</p> : <div className="booking-layout">
              <div className="booking-main">
                <div className="step-heading"><span className="step-number">01</span><div><h3>Elegí tu experiencia</h3><p>Todos nuestros tratamientos están pensados para tu bienestar.</p></div></div>
                <div className="service-list">{services.map((service) => <button type="button" key={service.id} onClick={() => { if (selected.id !== service.id) { setSelected(service); setTime(null); setSuccess(false); setReservationError(''); setHorariosError(''); if (date) setHorariosLoading(true) } }} className={'service-card ' + (selected.id === service.id ? 'selected' : '')} aria-pressed={selected.id === service.id}><span className="service-icon">{service.symbol}</span><span className="service-copy"><strong>{service.name}</strong><small>{service.detail}</small><span className="service-meta">◷ {service.duration} min <i /> {money(service.price)}</span></span><span className="radio-dot" /></button>)}</div>
                <div className="step-heading step-two"><span className="step-number">02</span><div><h3>Elegí día y horario</h3><p>Consultamos la disponibilidad para la duración de tu experiencia.</p></div></div>
                <div className="calendar-head"><strong>Próximos días</strong><div><button aria-label="Días anteriores" disabled={dayOffset <= 7} onClick={() => setDayOffset(Math.max(7, dayOffset - 6))}>←</button><button aria-label="Días siguientes" disabled={days[5]! >= limit} onClick={() => setDayOffset(dayOffset + 6)}>→</button></div></div>
                <div className="days">{days.map((day) => { const key = isoDate(day); const disabled = day.getUTCDay() === 0 || day > limit; return <button key={key} type="button" disabled={disabled} aria-pressed={date === key} className={date === key ? 'day chosen' : 'day'} onClick={() => { if (key !== date) { setDate(key); setTime(null); setHorarios([]); setHorariosError(''); setHorariosLoading(true); setReservationError(''); setSuccess(false) } }}><span>{new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' }).format(day)}</span><strong>{day.getUTCDate()}</strong><small>{new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' }).format(day)}</small></button> })}</div>
                <div className="time-label">Horarios disponibles <span>· &nbsp; Hora de Argentina</span></div>{!date ? <p>Elegí una fecha para consultar horarios.</p> : horariosLoading ? <p role="status">Consultando disponibilidad…</p> : horariosError ? <div className="auth-error" role="alert">{horariosError} <button onClick={() => { setHorariosLoading(true); setAvailabilityVersion((v) => v + 1) }}>Reintentar</button></div> : horarios.length === 0 ? <p>No hay horarios disponibles para este día y servicio.</p> : <div className="times">{horarios.map((slot) => <button key={slot.inicio} type="button" aria-pressed={time?.inicio === slot.inicio} className={time?.inicio === slot.inicio ? 'time chosen' : 'time'} onClick={() => { setTime(slot); setReservationError(''); setSuccess(false) }}>{slot.hora}</button>)}</div>}
              </div>
              <aside className="summary"><div className="summary-top"><span className="eyebrow">TU RESERVA</span><span className="summary-spark">✳</span></div><h3>Un momento<br /><em>para vos.</em></h3><p className="summary-intro">Tu próxima pausa está cada vez más cerca.</p><div className="summary-line" /><div className="summary-item"><span>Experiencia</span><strong>{selected.name}</strong></div><div className="summary-item"><span>Duración</span><strong>{selected.duration} minutos</strong></div><div className="summary-item"><span>Fecha</span><strong className="capitalize">{displayDate(date)}</strong></div><div className="summary-item"><span>Horario</span><strong>{time?.hora || 'Elegí un horario'}</strong></div><div className="summary-line" /><div className="summary-total"><span>Valor de referencia</span><strong>{money(selected.price)}</strong></div>{!usuario ? <button className="primary-button" onClick={() => { setReturnAfterLogin('reserva'); setView('acceso'); window.scrollTo(0, 0) }}>Iniciar sesión para reservar <span>↗</span></button> : usuario.rol !== 'CLIENTE' ? <p className="auth-error">Para reservar necesitás una cuenta de cliente.</p> : <button className="primary-button" disabled={!date || !time || success || reserving || horariosLoading} onClick={reserve}>{reserving ? 'Enviando…' : 'Solicitar reserva'} <span>↗</span></button>}{reservationError && <p className="auth-error" role="alert">{reservationError}</p>}{success ? <p className="success" role="status">✓ Reserva creada y pendiente de asignación. Podés consultarla en Mis turnos.</p> : <p className="summary-foot">✦ &nbsp; Cancelación hasta 24 h antes.<br />&nbsp;&nbsp;&nbsp;&nbsp; El equipo confirmará tu turno.</p>}</aside>
            </div>}
          </section>
          <section className="bottom-note"><span>✳</span><div><h2>Hacé espacio para vos.</h2><p>Pequeñas pausas, grandes momentos de bienestar.</p></div><a href="#reserva">Reservar mi momento ↗</a></section>
        </main>
      ) : view === 'acceso' ? <AccessView navigate={setView} onError={showApiError} onLogin={(next) => { setUsuario(next); setSessionError(''); setView(returnAfterLogin); setReturnAfterLogin('home') }} /> : usuario && ((view === 'mis-turnos' && usuario.rol === 'CLIENTE') || (view === 'agenda' && usuario.rol === 'TRABAJADOR') || (view === 'admin' && usuario.rol === 'ADMIN')) ? <GestionViews key={usuario.id} usuario={usuario} onError={showApiError} navigate={setView} onCatalogChange={() => { setServicesLoading(true); setServicesVersion((v) => v + 1) }} /> : <main className="role-page"><p>Iniciá sesión para acceder a esta sección.</p><button onClick={() => setView('acceso')}>Iniciar sesión</button></main>}
      <footer className="site-footer"><div className="footer-main"><div><span className="footer-brand">✳ &nbsp; sentirse bien</span><p>Un espacio para volver a vos.<br />Una pausa para sentirte bien.</p></div><div className="footer-links"><strong>EXPLORÁ</strong><button onClick={() => { setView('home'); window.scrollTo(0, 0) }}>Inicio</button><button onClick={() => { setView('reserva'); window.scrollTo(0, 0) }}>Reservar turno</button>{usuario?.rol === 'ADMIN' && <button onClick={() => { setView('admin'); window.scrollTo(0, 0) }}>Administración</button>}</div><div className="footer-hours"><strong>ENCONTRANOS</strong><span>C. French 414, H3506</span><span>Resistencia, Chaco</span><a href="https://maps.app.goo.gl/L6QbMahxKG94x45J6" target="_blank" rel="noopener noreferrer">Ver ubicación en el mapa ↗</a></div><div className="footer-hours"><strong>NUESTROS HORARIOS</strong><span>Lunes a sábado</span><span>9:00 a 17:00 h</span></div></div><div className="footer-bottom"><span>© Sentirse Bien · Demo</span><span>Hecho con calma y dedicación &nbsp; ✳</span></div></footer>
    </div>
  )
}
export default App
