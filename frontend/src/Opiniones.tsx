import { useEffect, useState, type FormEvent } from 'react'
import { opinionesApi, type Opinion, type ResumenIA } from './services/opiniones'
import { ApiError } from './services/auth'
import ejemplos from './opiniones-ejemplo.json'
import resumenDemostracion from './resumen-demostracion.json'
import resumenBooking from './resumen-booking.json'
import './Opiniones.css'

function Estrellas({ value }: { value: number }) { return <span className="opiniones-stars" aria-label={`${value} de 5 estrellas`}>{'★'.repeat(value)}{'☆'.repeat(5 - value)}</span> }

export function OpinionesHome() {
  const [items, setItems] = useState<Opinion[]>([])
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [intento, setIntento] = useState(0)
  useEffect(() => { let active = true; opinionesApi.publicas().then((data) => { if (active) { setItems(data); setEstado('listo') } }).catch(() => { if (active) setEstado('error') }); return () => { active = false } }, [intento])
  const ejemplosVisibles = estado === 'listo' && items.length === 0
  return <section className="opiniones-home" aria-labelledby="opiniones-titulo"><div className="opiniones-heading"><span className="eyebrow">EXPERIENCIAS COMPARTIDAS</span><h2 id="opiniones-titulo">Lo que se siente <em>bien.</em></h2><p>Un espacio para compartir cómo se vivió cada momento.</p></div>
    {estado === 'cargando' ? <p role="status">Cargando opiniones…</p> : estado === 'error' ? <p role="alert">No pudimos cargar las opiniones. <button onClick={() => { setEstado('cargando'); setIntento((n) => n + 1) }}>Reintentar</button></p> : <>{ejemplosVisibles && <p className="opiniones-demo">Ejemplos ficticios para esta demostración.</p>}<div className="opiniones-grid">{ejemplosVisibles ? ejemplos.map((item) => <article className="opinion-card" key={item.nombre}><Estrellas value={item.puntuacion} /><p>“{item.texto}”</p><strong>{item.nombre} · Ejemplo</strong></article>) : items.slice(0, 6).map((item) => <article className="opinion-card" key={item.id}><Estrellas value={item.puntuacion} /><p>“{item.comentario}”</p><strong>{item.clienteNombre} · {item.servicioNombre}</strong></article>)}</div></>}
  </section>
}

export function OpinionCliente({ turnoId, onError }: { turnoId: number; onError: (e: unknown) => boolean }) {
  const [existing, setExisting] = useState<Opinion | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [puntuacion, setPuntuacion] = useState(5)
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { let active = true; opinionesApi.mias().then((lista) => { if (active) setExisting(lista.find((o) => o.turnoId === turnoId) ?? null) }).catch((e: unknown) => { if (active && !onError(e)) setError(e instanceof Error ? e.message : 'No se pudieron cargar tus opiniones.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [turnoId, onError])
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('')
    try { await opinionesApi.crear(turnoId, puntuacion, comentario); const lista = await opinionesApi.mias(); setExisting(lista.find((o) => o.turnoId === turnoId) ?? null); setEditing(false) }
    catch (err) { if (!onError(err)) setError(err instanceof Error ? err.message : 'No se pudo guardar la opinión.') } finally { setBusy(false) }
  }
  if (loading) return <p role="status">Cargando opinión…</p>
  return <div className="opinion-client">{error && <p className="auth-error" role="alert">{error}</p>}{existing ? <div><Estrellas value={existing.puntuacion} /><p>Tu opinión: {existing.comentario}</p>{!existing.visible && <p>Tu opinión está oculta por administración.</p>}</div> : editing ? <form onSubmit={guardar}><label>Puntuación <select value={puntuacion} onChange={(e) => setPuntuacion(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} de 5</option>)}</select></label><label>Tu opinión <textarea required minLength={5} maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} /></label><div className="opinion-actions"><button className="demo-primary compact" disabled={busy}>Publicar opinión</button><button type="button" className="demo-outline" disabled={busy} onClick={() => setEditing(false)}>Volver</button></div></form> : <button className="demo-outline" onClick={() => setEditing(true)}>Dejar una opinión</button>}</div>
}

export function OpinionesAdmin({ onError }: { onError: (e: unknown) => boolean }) {
  const [items, setItems] = useState<Opinion[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<number | null>(null)
  const [version, setVersion] = useState(0)
  const [fuente, setFuente] = useState<'spa' | 'demo'>('spa')
  const [resumen, setResumen] = useState<ResumenIA | null>(null)
  const [analizando, setAnalizando] = useState(false)
  const [errorIA, setErrorIA] = useState('')
  async function analizar() { setAnalizando(true); setResumen(null); setErrorIA(''); try { setResumen(await opinionesApi.resumen(fuente)) } catch (e) { if (!(e instanceof ApiError && (e.status === 401 || e.status === 403) && onError(e))) setErrorIA(e instanceof Error ? e.message : 'No se pudo generar el resumen.') } finally { setAnalizando(false) } }
  useEffect(() => { let active = true; opinionesApi.administracion().then((data) => { if (active) { setItems(data); setError('') } }).catch((e: unknown) => { if (active && !onError(e)) setError(e instanceof Error ? e.message : 'No se pudieron cargar las opiniones.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [onError, version])
  async function toggle(item: Opinion) { setBusy(item.id); setError(''); try { await opinionesApi.visibilidad(item.id, !item.visible); setVersion((v) => v + 1) } catch (e) { if (!onError(e)) setError(e instanceof Error ? e.message : 'No se pudo cambiar la visibilidad.') } finally { setBusy(null) } }
  return <section className="management opiniones-admin"><div className="management-heading"><div><span className="eyebrow">EXPERIENCIAS COMPARTIDAS</span><h2>Opiniones de clientes</h2><p>Revisá las opiniones y elegí cuáles se muestran en el inicio.</p></div></div><div className="resumen-ia"><h3>Resumen de opiniones con IA</h3><div className="resumen-guardado"><h4>Resumen de demostración guardado</h4><p>Ejemplo ficticio · {resumenDemostracion.originales.length} opiniones · {resumenDemostracion.fecha.split('-').reverse().join('/')} · {resumenDemostracion.modelo}</p><p>{resumenDemostracion.nota} Es una instantánea: no se actualiza con las opiniones nuevas.</p><p className="resumen-ia-texto">{resumenDemostracion.resumen}</p><details><summary>Consultar opiniones ficticias originales ({resumenDemostracion.originales.length})</summary>{resumenDemostracion.originales.map((item) => <article key={item.nombre}><strong>{item.nombre} · Ejemplo ficticio</strong><p>{item.texto}</p></article>)}</details></div><div className="resumen-guardado resumen-booking"><h4>Resumen guardado de la muestra de Booking</h4><p>Muestra externa · {resumenBooking.cantidad} opiniones · {resumenBooking.fecha.split('-').reverse().join('/')} · {resumenBooking.modelo}</p><p>{resumenBooking.nota} Es una instantánea y no se actualiza automáticamente.</p><p className="resumen-ia-texto">{resumenBooking.resumen}</p><p><a href={resumenBooking.url} target="_blank" rel="noreferrer">Consultar la fuente de Booking.com ↗</a></p><p>Las opiniones originales se pueden consultar en el análisis local cuando la muestra de Booking esté disponible.</p></div><details className="resumen-local"><summary>Generar un resumen en local con Gemma</summary><p>Requiere Ollama y Gemma ejecutándose en la computadora donde funciona la API. El resultado es orientativo y puede contener errores.</p><label>Fuente <select value={fuente} disabled={analizando} onChange={(e) => { setFuente(e.target.value as 'spa' | 'demo'); setResumen(null); setErrorIA('') }}><option value="spa">Opiniones de Sentirse Bien</option><option value="demo">Muestra de Booking (demostración)</option></select></label> <button className="demo-primary compact" disabled={analizando} onClick={() => void analizar()}>{analizando ? 'Generando resumen…' : 'Generar resumen'}</button>{analizando && <p role="status">Gemma está analizando las opiniones. Puede tardar unos minutos.</p>}{errorIA && <p className="auth-error" role="alert">{errorIA}</p>}{resumen && <div><p><strong>{resumen.cantidad} opiniones analizadas</strong> · {resumen.fuente === 'demo' ? 'Muestra externa de Booking; no son opiniones de Sentirse Bien.' : resumen.ejemplos ? 'Ejemplos ficticios del inicio: todavía no hay opiniones guardadas.' : 'Opiniones del spa, visibles y ocultas.'} {resumen.fuente === 'demo' ? ' Se analizan hasta 50 de la muestra.' : ' Se analizan hasta 50 de las más recientes.'}</p><p className="resumen-ia-texto">{resumen.resumen}</p><details><summary>Consultar opiniones originales ({resumen.cantidad})</summary>{resumen.originales.map((item) => <article key={item.id}><strong>Opinión {item.id}</strong><p>{item.texto}</p></article>)}</details></div>}</details></div>{error && <p role="alert" className="auth-error">{error} <button onClick={() => { setLoading(true); setVersion((v) => v + 1) }}>Reintentar</button></p>}{loading ? <p role="status">Cargando opiniones…</p> : items.length === 0 ? <p>Aún no hay opiniones.</p> : <div className="catalog-list">{items.map((item) => <article className="catalog-row" key={item.id}><div><strong>{item.clienteNombre} · {item.servicioNombre}</strong><Estrellas value={item.puntuacion} /><p>{item.comentario}</p><small>{item.visible ? 'Visible en el inicio' : 'Oculta'}</small></div><button className="demo-outline" disabled={busy !== null} onClick={() => void toggle(item)}>{item.visible ? 'Ocultar' : 'Mostrar'}</button></article>)}</div>}</section>
}

