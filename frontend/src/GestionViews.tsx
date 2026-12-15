import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { gestionApi, type DatosServicio, type Habilitacion, type Turno } from './services/gestion'
import { ApiError, type Usuario } from './services/auth'
import type { Servicio } from './services/reservas'
import { UsuariosAdmin } from './UsuariosAdmin'
import { OpinionCliente, OpinionesAdmin } from './Opiniones'
import { clientePuedeCancelar, filtrarTurnos, type FiltroTurnos } from './services/filtros-turnos'

type Rol = 'CLIENTE' | 'TRABAJADOR' | 'ADMIN'
const etiquetas: Record<Turno['estado'], string> = { PENDIENTE_ASIGNACION: 'Pendiente de asignación', ASIGNADO: 'Asignado', CONFIRMADO: 'Confirmado', CANCELADO: 'Cancelado', COMPLETADO: 'Completado' }
const fecha = (valor: string) => new Intl.DateTimeFormat('es-AR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(valor))
const vacio: DatosServicio = { nombre: '', descripcion: '', duracion: 60, precio: '' }

export function GestionViews({ usuario, navigate, onCatalogChange, onError }: { usuario: Usuario; navigate: (vista: 'reserva') => void; onCatalogChange: () => void; onError: (error: unknown) => boolean }) {
  const rol = usuario.rol as Rol
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [trabajadores, setTrabajadores] = useState<Usuario[]>([])
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [habilitaciones, setHabilitaciones] = useState<Habilitacion[]>([])
  const [disponibles, setDisponibles] = useState<Record<number, number[] | null>>({})
  const [filtro, setFiltro] = useState<FiltroTurnos>('todos')
  const [busqueda, setBusqueda] = useState('')
  const [loading, setLoading] = useState(true)
  const [ahora, setAhora] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [selection, setSelection] = useState<Record<number, string>>({})
  const [cancelId, setCancelId] = useState<number | null>(null)
  const [motivo, setMotivo] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState<DatosServicio>(vacio)

  const cargar = useCallback(async () => {
    setLoading(true); setError(''); setAhora(Date.now())
    try {
      if (rol === 'ADMIN') {
        const [t, w, s, h] = await Promise.all([gestionApi.turnos(), gestionApi.trabajadores(), gestionApi.servicios(), gestionApi.habilitaciones()])
        const pendientes = t.filter((turno) => turno.estado === 'PENDIENTE_ASIGNACION' && new Date(turno.fechaHoraInicio).getTime() > Date.now())
        const consultas = await Promise.allSettled(pendientes.map((turno) => gestionApi.trabajadoresDisponibles(turno.id)))
        const resultados: Record<number, number[] | null> = {}
        for (let i = 0; i < pendientes.length; i++) {
          const resultado = consultas[i]!
          if (resultado.status === 'rejected') { if (onError(resultado.reason)) return; resultados[pendientes[i]!.id] = null }
          else resultados[pendientes[i]!.id] = resultado.value
        }
        setDisponibles(resultados); setTurnos(t); setTrabajadores(w.filter((item) => item.activo)); setServicios(s); setHabilitaciones(h)
      } else setTurnos(await gestionApi.turnos())
    } catch (e) { if (!onError(e)) setError(e instanceof Error ? e.message : 'No se pudieron cargar los datos.') }
    finally { setLoading(false) }
  }, [rol, onError])
  useEffect(() => { void Promise.resolve().then(cargar) }, [cargar])

  async function ejecutar(operacion: () => Promise<unknown>, mensaje: string, catalogo = false) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try { await operacion(); setMessage(mensaje); setCancelId(null); setMotivo(''); await cargar(); if (catalogo) onCatalogChange() }
    catch (e) { if (!onError(e)) { if (e instanceof ApiError && e.status === 409) await cargar(); else await cargarSinPerderError(); setError(e instanceof Error ? e.message : 'No se pudo completar la operación.') } }
    finally { setBusy(false) }
  }
  async function cargarSinPerderError() {
    try { setTurnos(await gestionApi.turnos()) } catch { /* conservar el error original */ }
  }
  const turnosFiltrados = filtrarTurnos(turnos, filtro, busqueda, ahora)
  function guardarServicio(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const datos = { ...form, nombre: form.nombre.trim(), descripcion: form.descripcion.trim() }
    void ejecutar(async () => { if (editing === null) await gestionApi.crearServicio(datos); else await gestionApi.editarServicio(editing, datos); setEditing(null); setForm(vacio) }, 'Servicio guardado.', true)
  }

  return <main className="role-page" id="inicio">
    <div className="role-heading"><div><span className="eyebrow">{rol === 'ADMIN' ? 'ESPACIO DE GESTIÓN' : rol === 'TRABAJADOR' ? 'ESPACIO DEL EQUIPO' : 'TU ESPACIO PERSONAL'}</span><h1>{rol === 'ADMIN' ? 'Administración' : rol === 'TRABAJADOR' ? 'Mi agenda' : 'Mis turnos'}<em>.</em></h1><p>Hola, {usuario.nombre}. Consultá y gestioná tus turnos.</p></div>{rol === 'CLIENTE' && <button className="demo-primary compact" onClick={() => navigate('reserva')}>Reservar un turno ↗</button>}</div>
    {error && <p className="auth-error" role="alert">{error} <button onClick={() => void cargar()}>Reintentar</button></p>}{message && <p className="form-message" role="status">{message}</p>}
    {loading ? <p role="status">Cargando turnos…</p> : <section><div className="role-section-title"><h2>Turnos</h2><span className="role-count">{turnosFiltrados.length} de {turnos.length} turnos</span></div>{rol !== 'TRABAJADOR' && <div className="turno-filtros"><label>Mostrar <select value={filtro} onChange={(e) => setFiltro(e.target.value as FiltroTurnos)}><option value="todos">Todos los turnos</option><option value="proximos">Próximos</option><option value="historial">Historial</option><option value="PENDIENTE_ASIGNACION">Pendientes de asignación</option><option value="ASIGNADO">Asignados</option><option value="CONFIRMADO">Confirmados</option><option value="CANCELADO">Cancelados</option><option value="COMPLETADO">Completados</option></select></label><label>Buscar {rol === 'ADMIN' ? 'cliente, profesional o servicio' : 'servicio o profesional'} <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Escribí para buscar" /></label></div>}<div className="appointment-stack">{turnosFiltrados.map((t) => {
      const futuro = new Date(t.fechaHoraInicio).getTime() > ahora
      const activo = ['PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO'].includes(t.estado)
      const opciones = trabajadores.filter((w) => disponibles[t.id]?.includes(w.id))
      return <article className="appointment-card" key={t.id}><div className="appointment-icon">✳</div><div className="appointment-info"><span className="role-badge green">{etiquetas[t.estado]}</span><h3>{t.servicioNombre}</h3><p className="capitalize">◷ {fecha(t.fechaHoraInicio)} h</p>{rol !== 'CLIENTE' && <p>Cliente: {t.clienteNombre}</p>}{t.trabajadorNombre && <p>Profesional: {t.trabajadorNombre}</p>}{t.motivoCancelacion && <p>Motivo: {t.motivoCancelacion}</p>}
      {rol === 'ADMIN' && t.estado === 'PENDIENTE_ASIGNACION' && futuro && <div className="assign">{disponibles[t.id] === null ? <p>No se pudo consultar la disponibilidad. <button onClick={() => void cargar()}>Reintentar</button></p> : opciones.length === 0 ? <p>No hay profesionales disponibles para asignar este turno.</p> : <><select aria-label={`Profesional para turno ${t.id}`} value={selection[t.id] ?? ''} onChange={(e) => setSelection({ ...selection, [t.id]: e.target.value })}><option value="">Seleccionar profesional disponible</option>{opciones.map((w) => <option key={w.id} value={w.id}>{w.nombre} {w.apellido}</option>)}</select><button disabled={busy || !opciones.some((w) => String(w.id) === selection[t.id])} onClick={() => void ejecutar(() => gestionApi.actuar(t.id, 'asignar', { trabajadorId: Number(selection[t.id]) }), 'Profesional asignado.')}>Asignar</button></>}</div>}
      <div className="worker-actions">{rol === 'TRABAJADOR' && t.estado === 'ASIGNADO' && futuro && <><button disabled={busy} className="demo-outline" onClick={() => void ejecutar(() => gestionApi.actuar(t.id, 'rechazar'), 'Asignación rechazada.')}>Rechazar</button><button disabled={busy} className="demo-primary compact" onClick={() => void ejecutar(() => gestionApi.actuar(t.id, 'confirmar'), 'Turno confirmado.')}>Confirmar</button></>}{rol !== 'CLIENTE' && t.estado === 'CONFIRMADO' && new Date(t.fechaHoraFin).getTime() <= ahora && <button disabled={busy} className="demo-outline" onClick={() => void ejecutar(() => gestionApi.actuar(t.id, 'completar'), 'Turno completado.')}>Marcar completado</button>}{rol !== 'TRABAJADOR' && activo && futuro && (rol === 'ADMIN' || clientePuedeCancelar(t, ahora)) && (cancelId === t.id ? <div className="confirm-inline">{rol === 'ADMIN' && <label>Motivo <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} required /></label>}<button disabled={busy || (rol === 'ADMIN' && !motivo.trim())} onClick={() => void ejecutar(() => gestionApi.actuar(t.id, 'cancelar', rol === 'ADMIN' ? { motivo } : {}), 'Turno cancelado.')}>Confirmar cancelación</button><button disabled={busy} onClick={() => { setCancelId(null); setMotivo('') }}>Volver</button></div> : <button className="subtle-action" disabled={busy} onClick={() => setCancelId(t.id)}>Cancelar turno</button>)}</div>{rol === 'CLIENTE' && activo && futuro && !clientePuedeCancelar(t, ahora) && <p>El plazo de cancelación de 24 horas ya finalizó.</p>}{rol === 'CLIENTE' && t.estado === 'COMPLETADO' && <OpinionCliente turnoId={t.id} onError={onError} />}</div></article>
    })}{turnosFiltrados.length === 0 && <p className="role-empty">{turnos.length === 0 ? 'No hay turnos para mostrar.' : 'No hay turnos que coincidan con los filtros.'}</p>}</div>{rol === 'CLIENTE' && <p className="role-footnote">Podés cancelar hasta 24 horas antes del turno.</p>}</section>}
    {rol === 'ADMIN' && <section className="management catalog"><div className="management-heading"><div><span className="eyebrow">CATÁLOGO Y EQUIPO</span><h2>Servicios y profesionales</h2></div></div>
      <form onSubmit={guardarServicio} className="access-card"><h3>{editing === null ? 'Agregar servicio' : 'Editar servicio'}</h3><label>Nombre <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></label><label>Descripción <input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></label><label>Duración en minutos <input type="number" min="1" required value={form.duracion} onChange={(e) => setForm({ ...form, duracion: Number(e.target.value) })} /></label><label>Precio <input required inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} /></label><button disabled={busy} className="demo-primary compact">Guardar servicio</button>{editing !== null && <button type="button" onClick={() => { setEditing(null); setForm(vacio) }}>Cancelar edición</button>}</form>
      <div className="catalog-list">{servicios.map((s) => <article className="catalog-row" key={s.id}><div><strong>{s.nombre}</strong><small>{s.duracion} min · $ {s.precio}</small></div><button className="demo-outline" onClick={() => { setEditing(s.id); setForm({ nombre: s.nombre, descripcion: s.descripcion ?? '', duracion: s.duracion, precio: s.precio }) }}>Editar</button><button className="demo-outline" disabled={busy} onClick={() => { if (window.confirm(`¿Desactivar ${s.nombre}?`)) void ejecutar(() => gestionApi.desactivarServicio(s.id), 'Servicio desactivado.', true) }}>Desactivar</button></article>)}</div>
      <h3>Habilitaciones del equipo</h3><p>Los profesionales habilitados pueden recibir turnos del servicio. La asignación comprueba su disponibilidad.</p><div className="catalog-list">{trabajadores.map((w) => <article className="catalog-row worker-catalog" key={w.id}><div><strong>{w.nombre} {w.apellido}</strong><div className="skills-list">{servicios.map((s) => { const habilitado = habilitaciones.some((h) => h.trabajadorId === w.id && h.servicioId === s.id); return <button key={s.id} className="demo-outline" disabled={busy} onClick={() => void ejecutar(() => habilitado ? gestionApi.deshabilitar(w.id, s.id) : gestionApi.habilitar(w.id, s.id), habilitado ? 'Habilitación retirada.' : 'Profesional habilitado para el servicio.')}>{s.nombre}: {habilitado ? 'quitar habilitación' : 'habilitar'}</button> })}</div></div></article>)}</div>{trabajadores.length === 0 && <p>No hay profesionales activos.</p>}
    </section>}
    {rol === 'ADMIN' && <OpinionesAdmin onError={onError} />}
    {rol === 'ADMIN' && <UsuariosAdmin onError={onError} onChange={() => { void cargar() }} />}
  </main>
}
