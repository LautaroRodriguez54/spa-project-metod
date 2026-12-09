import { useMemo, useState } from 'react'
import { AccessView, AdminCatalog, MyBookings, WorkerAgenda } from './DemoViews'
import './App.css'

type Service = { id: number; name: string; detail: string; duration: number; price: number; symbol: string }
type Booking = { id: number; name: string; service: string; date: string; time: string; status: 'Pendiente' | 'Asignado'; worker: string }
const services: Service[] = [
  { id: 1, name: 'Masaje relajante', detail: 'Un momento para soltar tensiones y volver a vos.', duration: 60, price: 28000, symbol: '✳' },
  { id: 2, name: 'Limpieza facial', detail: 'Un ritual suave para renovar y cuidar tu piel.', duration: 50, price: 24000, symbol: '✧' },
  { id: 3, name: 'Ritual de bienestar', detail: 'Una pausa completa para cuerpo y mente.', duration: 90, price: 38000, symbol: '❋' },
]
const staff = ['Sofía Martínez', 'Lucía Fernández', 'Valentina Ruiz']
const initialBookings: Booking[] = [
  { id: 1, name: 'María González', service: 'Masaje relajante', date: '2026-12-14', time: '10:00', status: 'Pendiente', worker: '' },
  { id: 2, name: 'Camila Romero', service: 'Limpieza facial', date: '2026-12-14', time: '11:30', status: 'Asignado', worker: 'Sofía Martínez' },
  { id: 3, name: 'Lucía Pérez', service: 'Ritual de bienestar', date: '2026-12-15', time: '14:00', status: 'Pendiente', worker: '' },
]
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
  const [selected, setSelected] = useState(services[0]!)
  const [dayOffset, setDayOffset] = useState(7)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [bookings, setBookings] = useState(initialBookings)
  const [success, setSuccess] = useState(false)
  const [filter, setFilter] = useState<'Todos' | 'Pendiente' | 'Asignado'>('Todos')
  const [assignments, setAssignments] = useState<Record<number, string>>({})
  const today = localDate(0)
  const limit = new Date(today)
  const originalDay = limit.getUTCDate()
  limit.setUTCDate(1)
  limit.setUTCMonth(limit.getUTCMonth() + 1)
  const lastDay = new Date(Date.UTC(limit.getUTCFullYear(), limit.getUTCMonth() + 1, 0)).getUTCDate()
  limit.setUTCDate(Math.min(originalDay, lastDay))
  const days = Array.from({ length: 6 }, (_, i) => localDate(dayOffset + i))
  const visibleBookings = useMemo(() => filter === 'Todos' ? bookings : bookings.filter((booking) => booking.status === filter), [bookings, filter])
  const pending = bookings.filter((booking) => booking.status === 'Pendiente').length

  function reserve() {
    if (!date || !time || !name.trim()) return
    setBookings((old) => [{ id: Date.now(), name: name.trim(), service: selected.name, date, time, status: 'Pendiente', worker: '' }, ...old])
    setSuccess(true)
  }

  return (
    <div className="app-shell">
      <div className="demo-banner">✦ &nbsp; Vista de demostración <span>·</span> Los datos son ficticios y no se guardan</div>
      <header className="header">
        <a className="brand" href="#inicio" onClick={() => setView('home')} aria-label="Sentirse Bien, inicio">
          <span className="brand-mark">✳</span><span><strong>sentirse bien</strong><small>SPA &amp; BIENESTAR</small></span>
        </a>
        <nav className="nav" aria-label="Navegación principal">
          <button className={view === 'home' ? 'nav-active' : ''} onClick={() => setView('home')}>Inicio</button>
          <button className={view === 'reserva' ? 'nav-active' : ''} onClick={() => setView('reserva')}>Reservar turno</button>
          <button className={view === 'mis-turnos' ? 'nav-active' : ''} onClick={() => setView('mis-turnos')}>Mis turnos</button>
          <button className={view === 'agenda' ? 'nav-active' : ''} onClick={() => setView('agenda')}>Mi agenda</button>
          <button className={view === 'admin' ? 'nav-active' : ''} onClick={() => setView('admin')}>Administración</button>
        </nav>
        <div className="header-right"><button className="account-button" onClick={() => setView('acceso')}>Mi cuenta ↗</button></div>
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
          <section className="home-experiences"><div className="home-section-heading"><div><span className="eyebrow">ELEGÍ TU MOMENTO</span><h2>Bienestar a tu <em>manera.</em></h2></div><p>Pequeños rituales para volver a vos.</p></div><div className="home-experience-grid">{services.map((service) => <article className="home-experience-card" key={service.id}><div className="home-experience-art" aria-hidden="true">{service.symbol}</div><div className="home-experience-copy"><span className="eyebrow">EXPERIENCIA DE BIENESTAR</span><h3>{service.name}</h3><p>{service.detail}</p><button onClick={() => { setSelected(service); setView('reserva'); window.scrollTo(0, 0) }}>Conocer experiencia <span>↗</span></button></div></article>)}</div></section>
          <section className="home-faq" id="preguntas"><div><span className="eyebrow">ESTAMOS PARA ACOMPAÑARTE</span><h2>Preguntas <em>frecuentes.</em></h2><p>Queremos que disfrutes tu experiencia con tranquilidad.</p></div><div className="faq-panel"><span className="faq-icon">✳</span><div><strong>Estamos preparando esta sección</strong><p>Pronto vas a encontrar acá las respuestas a tus preguntas.</p></div><span className="faq-soon">EN CONSTRUCCIÓN</span></div></section>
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
            <div className="booking-layout">
              <div className="booking-main">
                <div className="step-heading"><span className="step-number">01</span><div><h3>Elegí tu experiencia</h3><p>Todos nuestros tratamientos están pensados para tu bienestar.</p></div></div>
                <div className="service-list">{services.map((service) => <button type="button" key={service.id} onClick={() => { setSelected(service); setTime(''); setSuccess(false) }} className={'service-card ' + (selected.id === service.id ? 'selected' : '')} aria-pressed={selected.id === service.id}><span className="service-icon">{service.symbol}</span><span className="service-copy"><strong>{service.name}</strong><small>{service.detail}</small><span className="service-meta">◷ {service.duration} min <i /> {money(service.price)}</span></span><span className="radio-dot" /></button>)}</div>
                <div className="step-heading step-two"><span className="step-number">02</span><div><h3>Elegí día y horario</h3><p>Horarios de muestra, sujetos a disponibilidad real.</p></div></div>
                <div className="calendar-head"><strong>Próximos días</strong><div><button aria-label="Días anteriores" disabled={dayOffset <= 7} onClick={() => setDayOffset(Math.max(7, dayOffset - 6))}>←</button><button aria-label="Días siguientes" disabled={days[5]! >= limit} onClick={() => setDayOffset(dayOffset + 6)}>→</button></div></div>
                <div className="days">{days.map((day) => { const key = isoDate(day); const disabled = day.getUTCDay() === 0 || day > limit; return <button key={key} type="button" disabled={disabled} className={date === key ? 'day chosen' : 'day'} onClick={() => { setDate(key); setTime(''); setSuccess(false) }}><span>{new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' }).format(day)}</span><strong>{day.getUTCDate()}</strong><small>{new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' }).format(day)}</small></button> })}</div>
                <div className="time-label">Horarios disponibles <span>· &nbsp; Muestra</span></div><div className="times">{['09:00', '10:00', '11:00', '14:00', '15:00'].map((slot) => <button key={slot} type="button" disabled={!date} className={time === slot ? 'time chosen' : 'time'} onClick={() => { setTime(slot); setSuccess(false) }}>{slot}</button>)}</div>
              </div>
              <aside className="summary"><div className="summary-top"><span className="eyebrow">TU RESERVA</span><span className="summary-spark">✳</span></div><h3>Un momento<br /><em>para vos.</em></h3><p className="summary-intro">Tu próxima pausa está cada vez más cerca.</p><div className="summary-line" /><div className="summary-item"><span>Experiencia</span><strong>{selected.name}</strong></div><div className="summary-item"><span>Duración</span><strong>{selected.duration} minutos</strong></div><div className="summary-item"><span>Fecha</span><strong className="capitalize">{displayDate(date)}</strong></div><div className="summary-item"><span>Horario</span><strong>{time || 'Elegí un horario'}</strong></div><div className="summary-line" /><div className="summary-total"><span>Valor de referencia</span><strong>{money(selected.price)}</strong></div><label className="name-label" htmlFor="name">Tu nombre</label><input id="name" value={name} onChange={(event) => { setName(event.target.value); setSuccess(false) }} placeholder="Escribí tu nombre" /><button className="primary-button" disabled={!date || !time || !name.trim() || success} onClick={reserve}>Solicitar reserva <span>↗</span></button>{success ? <p className="success" role="status">✓ Solicitud de prueba creada. Podés verla en Administración.</p> : <p className="summary-foot">✦ &nbsp; Cancelación hasta 24 h antes.<br />&nbsp;&nbsp;&nbsp;&nbsp; El equipo confirmará tu turno.</p>}</aside>
            </div>
          </section>
          <section className="bottom-note"><span>✳</span><div><h2>Hacé espacio para vos.</h2><p>Pequeñas pausas, grandes momentos de bienestar.</p></div><a href="#reserva">Reservar mi momento ↗</a></section>
        </main>
      ) : view === 'acceso' ? <AccessView navigate={setView} /> : view === 'mis-turnos' ? <MyBookings navigate={setView} /> : view === 'agenda' ? <WorkerAgenda /> : (
        <main className="admin-page" id="inicio">
          <div className="admin-heading"><div><span className="eyebrow">ESPACIO DE GESTIÓN</span><h1>Hola, equipo <em>Sentirse Bien.</em></h1><p>Un vistazo a los turnos y al bienestar que estamos creando.</p></div><button className="outline-button" onClick={() => setView('reserva')}>↗ &nbsp; Ver página de reservas</button></div>
          <div className="admin-cards"><div><span>✳</span><small>TURNOS DE MUESTRA</small><strong>{bookings.length.toString().padStart(2, '0')}</strong><p>Solicitudes registradas en esta sesión</p></div><div><span>◷</span><small>PENDIENTES DE ASIGNACIÓN</small><strong>{pending.toString().padStart(2, '0')}</strong><p>Esperan un profesional</p></div><div><span>♡</span><small>PROFESIONALES</small><strong>03</strong><p>Equipo de demostración</p></div></div>
          <section className="management"><div className="management-heading"><div><span className="eyebrow">ORGANIZÁ TU DÍA</span><h2>Gestión de turnos</h2><p>Revisá las solicitudes y asigná un profesional.</p></div><div className="filters" aria-label="Filtrar turnos">{(['Todos', 'Pendiente', 'Asignado'] as const).map((item) => <button key={item} className={filter === item ? 'active-filter' : ''} onClick={() => setFilter(item)}>{item === 'Pendiente' ? 'Pendientes' : item === 'Asignado' ? 'Asignados' : item}</button>)}</div></div>
            <div className="table-wrap"><table><thead><tr><th>CLIENTE</th><th>EXPERIENCIA</th><th>FECHA Y HORA</th><th>ESTADO</th><th>PROFESIONAL</th></tr></thead><tbody>{visibleBookings.map((booking) => <tr key={booking.id}><td><div className="client"><span>{booking.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><strong>{booking.name}</strong></div></td><td>{booking.service}</td><td><span className="capitalize">{displayDate(booking.date)}</span><small className="table-time">{booking.time} h</small></td><td><span className={'badge ' + (booking.status === 'Pendiente' ? 'badge-pending' : 'badge-assigned')}>● &nbsp; {booking.status}</span></td><td>{booking.status === 'Pendiente' ? <div className="assign"><select aria-label={'Profesional para ' + booking.name} value={assignments[booking.id] || ''} onChange={(event) => setAssignments({ ...assignments, [booking.id]: event.target.value })}><option value="">Seleccionar</option>{staff.map((person) => <option key={person}>{person}</option>)}</select><button disabled={!assignments[booking.id]} onClick={() => setBookings((old) => old.map((item) => item.id === booking.id ? { ...item, status: 'Asignado', worker: assignments[booking.id]! } : item))}>Asignar</button></div> : <span>{booking.worker}</span>}</td></tr>)}</tbody></table>{visibleBookings.length === 0 && <p className="empty">No hay turnos en esta categoría.</p>}</div>
          </section><AdminCatalog /><div className="admin-disclaimer">✦ &nbsp; Esta es una vista de prueba. Las acciones solo modifican los datos de esta sesión.</div>
        </main>
      )}
      <footer className="site-footer"><div className="footer-main"><div><span className="footer-brand">✳ &nbsp; sentirse bien</span><p>Un espacio para volver a vos.<br />Una pausa para sentirte bien.</p></div><div className="footer-links"><strong>EXPLORÁ</strong><button onClick={() => { setView('home'); window.scrollTo(0, 0) }}>Inicio</button><button onClick={() => { setView('reserva'); window.scrollTo(0, 0) }}>Reservar turno</button><button onClick={() => { setView('admin'); window.scrollTo(0, 0) }}>Administración</button></div><div className="footer-hours"><strong>NUESTROS HORARIOS</strong><span>Lunes a sábado</span><span>9:00 a 17:00 h</span></div></div><div className="footer-bottom"><span>© Sentirse Bien · Demo</span><span>Hecho con calma y dedicación &nbsp; ✳</span></div></footer>
    </div>
  )
}
export default App
