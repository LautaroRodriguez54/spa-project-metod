import { useEffect, useState, type FormEvent } from 'react'
import { gestionApi } from './services/gestion'
import type { Usuario } from './services/auth'

const initial = { nombre: '', apellido: '', email: '', password: '', rol: 'TRABAJADOR' as 'TRABAJADOR' | 'CLIENTE' }
export function UsuariosAdmin({ onChange, onError }: { onChange: () => void; onError: (error: unknown) => boolean }) {
  const [rol, setRol] = useState<'TRABAJADOR' | 'CLIENTE'>('TRABAJADOR')
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [form, setForm] = useState(initial)
  const [edit, setEdit] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    gestionApi.usuarios(rol).then((u) => { if (active) setUsuarios(u) }).catch((e: unknown) => { if (active && !onError(e)) setError(e instanceof Error ? e.message : 'No se pudieron cargar los usuarios.') })
    return () => { active = false }
  }, [rol, version, onError])
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (edit === null) await gestionApi.crearUsuario(form)
      else await gestionApi.editarUsuario(edit, { nombre: form.nombre, apellido: form.apellido, email: form.email })
      setForm(initial); setEdit(null); setNotice('Usuario guardado.'); setVersion((v) => v + 1); onChange()
    } catch (e) { if (!onError(e)) setError(e instanceof Error ? e.message : 'No se pudo guardar el usuario.') } finally { setBusy(false) }
  }
  async function deactivate(u: Usuario) {
    if (!window.confirm(`¿Desactivar a ${u.nombre} ${u.apellido}?`)) return
    setBusy(true); setError(''); setNotice('')
    try { await gestionApi.desactivarUsuario(u.id); setNotice('Usuario desactivado.'); setVersion((v) => v + 1); onChange() }
    catch (e) { if (!onError(e)) setError(e instanceof Error ? e.message : 'No se pudo desactivar el usuario.') } finally { setBusy(false) }
  }
  return <section className="management"><h2>Usuarios</h2><p>Gestioná los datos del equipo y de los clientes.</p>{error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="form-message" role="status">{notice}</p>}
    <form className="access-card" onSubmit={save}><h3>{edit === null ? 'Crear usuario' : 'Editar usuario'}</h3><label>Nombre <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></label><label>Apellido <input required value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} /></label><label>Correo electrónico <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>{edit === null && <><label>Contraseña inicial <input type="password" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><label>Rol <select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as 'TRABAJADOR' | 'CLIENTE' })}><option value="TRABAJADOR">Trabajador</option><option value="CLIENTE">Cliente</option></select></label></>}<button disabled={busy} className="demo-primary compact">Guardar usuario</button>{edit !== null && <button type="button" onClick={() => { setEdit(null); setForm(initial) }}>Cancelar edición</button>}</form>
    <div className="filters"><button className={rol === 'TRABAJADOR' ? 'active-filter' : ''} onClick={() => { setRol('TRABAJADOR'); setError('') }}>Equipo</button><button className={rol === 'CLIENTE' ? 'active-filter' : ''} onClick={() => { setRol('CLIENTE'); setError('') }}>Clientes</button></div><div className="catalog-list">{usuarios.map((u) => <article className="catalog-row" key={u.id}><div><strong>{u.nombre} {u.apellido}</strong><small>{u.email} · {u.activo ? 'Activo' : 'Inactivo'}</small></div><button className="demo-outline" disabled={busy} onClick={() => { setEdit(u.id); setForm({ nombre: u.nombre, apellido: u.apellido, email: u.email, password: '', rol: rol }) }}>Editar</button>{u.activo && <button className="demo-outline" disabled={busy} onClick={() => void deactivate(u)}>Desactivar</button>}</article>)}</div>
  </section>
}
