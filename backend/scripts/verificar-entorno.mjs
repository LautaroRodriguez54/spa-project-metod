import assert from 'node:assert/strict';
import pg from 'pg';
import { once } from 'node:events';
import { createServer } from 'node:http';

const url = process.env.DATABASE_URL;
if (url !== 'postgresql://spa_pruebas@127.0.0.1:55443/spa_aislado') throw new Error('La prueba requiere la base aislada local prevista.');
const { hashPassword } = await import('../src/modules/auth/auth.crypto.ts');
const { createApp } = await import('../src/app.ts');
const pool = new pg.Pool({ connectionString: url });
const server = createServer(createApp());
const password = 'SoloPrueba123!';
const hash = await hashPassword(password);
try {
  const admin = await pool.query('INSERT INTO public.usuario (nombre, apellido, email, "passwordHash", rol) VALUES ($1,$2,$3,$4,$5) RETURNING id', ['Ada','Prueba','admin@example.test',hash,'ADMIN']);
  const worker = await pool.query('INSERT INTO public.usuario (nombre, apellido, email, "passwordHash", rol) VALUES ($1,$2,$3,$4,$5) RETURNING id', ['Tomas','Prueba','trabajador@example.test',hash,'TRABAJADOR']);
  await pool.query('INSERT INTO public.usuario (nombre, apellido, email, "passwordHash", rol) VALUES ($1,$2,$3,$4,$5)', ['Otro','Trabajador','otro-trabajador@example.test',hash,'TRABAJADOR']);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;
  async function request(path, { method = 'GET', data, cookie } = {}) {
    const response = await fetch(base + path, { method, headers: { ...(data ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
    const text = await response.text();
    let parsed; try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${JSON.stringify(parsed)}`);
    return { data: parsed, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const adminSession = await request('/api/auth/login', { method: 'POST', data: { email: 'admin@example.test', password } });
  assert.ok(adminSession.cookie);
  await request('/api/usuarios', { method: 'POST', data: { nombre: 'Clara', apellido: 'Prueba', email: 'cliente@example.test', password } });
  await request('/api/usuarios', { method: 'POST', data: { nombre: 'Otro', apellido: 'Cliente', email: 'otro-cliente@example.test', password } });
  const clientSession = await request('/api/auth/login', { method: 'POST', data: { email: 'cliente@example.test', password } });
  const workerSession = await request('/api/auth/login', { method: 'POST', data: { email: 'trabajador@example.test', password } });
  const otroCliente = await request('/api/auth/login', { method: 'POST', data: { email: 'otro-cliente@example.test', password } });
  const otroTrabajador = await request('/api/auth/login', { method: 'POST', data: { email: 'otro-trabajador@example.test', password } });
  assert.ok(clientSession.cookie && workerSession.cookie);
  const service = await request('/api/servicios', { method: 'POST', cookie: adminSession.cookie, data: { nombre: 'Masaje de prueba', duracion: 60, precio: '1000' } });
  await request(`/api/turnos/trabajadores/${worker.rows[0].id}/servicios/${service.data.id}`, { method: 'PUT', cookie: adminSession.cookie });
  const turnosEjemplo = [];
  for (const [nombre, email, puntuacion, comentario] of [
    ['Lucía (ejemplo)', 'opinion1@example.test', 5, 'Una pausa muy linda para desconectar y volver con más energía.'],
    ['Mariana (ejemplo)', 'opinion2@example.test', 5, 'El ambiente transmite mucha calma y la atención fue muy cálida.'],
    ['Pablo (ejemplo)', 'opinion3@example.test', 4, 'Disfruté la experiencia y el tiempo para descansar.'],
  ]) {
    const sampleUser = await pool.query('INSERT INTO public.usuario (nombre, apellido, email, "passwordHash", rol) VALUES ($1,$2,$3,$4,\'CLIENTE\') RETURNING id', [nombre, 'Prueba', email, hash]);
    const sampleTurno = await pool.query(`INSERT INTO public.turno ("clienteId", "trabajadorId", "servicioId", "fechaHoraInicio", "fechaHoraFin", estado) VALUES ($1,$2,$3, NOW() - interval '2 days', NOW() - interval '2 days' + interval '1 hour', 'COMPLETADO') RETURNING id`, [sampleUser.rows[0].id, worker.rows[0].id, service.data.id]);
    turnosEjemplo.push(sampleTurno.rows[0].id);
    await pool.query('INSERT INTO public.opinion ("turnoId", "clienteId", puntuacion, comentario) VALUES ($1,$2,$3,$4)', [sampleTurno.rows[0].id, sampleUser.rows[0].id, puntuacion, comentario]);
  }
  await pool.query(`INSERT INTO public.turno ("clienteId", "trabajadorId", "servicioId", "fechaHoraInicio", "fechaHoraFin", estado) SELECT id,$1,$2,NOW()-interval '3 days',NOW()-interval '3 days'+interval '1 hour','COMPLETADO' FROM public.usuario WHERE email='cliente@example.test'`, [worker.rows[0].id, service.data.id]);
  const sampleSession = await request('/api/auth/login', { method: 'POST', data: { email: 'opinion1@example.test', password } });
  const opHeaders = { 'content-type': 'application/json', cookie: sampleSession.cookie };
  assert.equal((await fetch(base + '/api/opiniones', { method: 'POST', headers: opHeaders, body: JSON.stringify({ turnoId: turnosEjemplo[0], puntuacion: 5, comentario: 'Otra opinión' }) })).status, 409);
  assert.equal((await fetch(base + '/api/opiniones', { method: 'POST', headers: opHeaders, body: JSON.stringify({ turnoId: turnosEjemplo[1], puntuacion: 5, comentario: 'Turno ajeno' }) })).status, 403);
  const habilitaciones = await request('/api/turnos/habilitaciones', { cookie: adminSession.cookie });
  assert.ok(habilitaciones.data.some((h) => h.trabajadorId === worker.rows[0].id && h.servicioId === service.data.id));
  assert.equal((await fetch(base + '/api/turnos/habilitaciones', { headers: { cookie: clientSession.cookie } })).status, 403);
  const date = new Date(); date.setUTCDate(date.getUTCDate() + 9); while (date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1); date.setUTCHours(13, 0, 0, 0);
  const turno = await request('/api/turnos', { method: 'POST', cookie: clientSession.cookie, data: { servicioId: service.data.id, fechaHoraInicio: date.toISOString().replace('.000Z', 'Z') } });
  assert.equal(turno.data.estado, 'PENDIENTE_ASIGNACION');
  assert.equal((await fetch(base + '/api/opiniones', { method: 'POST', headers: { 'content-type': 'application/json', cookie: clientSession.cookie }, body: JSON.stringify({ turnoId: turno.data.id, puntuacion: 5, comentario: 'Turno pendiente' }) })).status, 403);
  const urlDisponibles = `/api/turnos/${turno.data.id}/trabajadores-disponibles`;
  assert.deepEqual((await request(urlDisponibles, { cookie: adminSession.cookie })).data, [worker.rows[0].id]);
  assert.equal((await fetch(base + urlDisponibles, { headers: { cookie: clientSession.cookie } })).status, 403);
  assert.equal((await fetch(base + `/api/turnos/trabajadores/${worker.rows[0].id}/servicios/${service.data.id}`, { method: 'DELETE', headers: { cookie: adminSession.cookie } })).status, 409);
  const clienteTurnos = await request('/api/turnos', { cookie: clientSession.cookie });
  assert.equal(clienteTurnos.data[0].servicioNombre, 'Masaje de prueba');
  assert.equal(clienteTurnos.data[0].clienteNombre, 'Clara Prueba');
  assert.equal((await request('/api/turnos', { cookie: otroCliente.cookie })).data.length, 0);
  assert.equal((await fetch(base + `/api/turnos/${turno.data.id}/cancelar`, { method: 'POST', headers: { cookie: otroCliente.cookie } })).status, 403);
  assert.equal((await request('/api/turnos', { cookie: workerSession.cookie })).data.some((t) => t.id === turno.data.id), false);
  const assigned = await request(`/api/turnos/${turno.data.id}/asignar`, { method: 'POST', cookie: adminSession.cookie, data: { trabajadorId: worker.rows[0].id } });
  assert.equal(assigned.data.estado, 'ASIGNADO');
  assert.equal((await fetch(base + urlDisponibles, { headers: { cookie: adminSession.cookie } })).status, 409);
  assert.equal((await request('/api/turnos', { cookie: otroTrabajador.cookie })).data.length, 0);
  assert.equal((await fetch(base + `/api/turnos/${turno.data.id}/confirmar`, { method: 'POST', headers: { cookie: otroTrabajador.cookie } })).status, 403);
  const agenda = await request('/api/turnos', { cookie: workerSession.cookie });
  assert.equal(agenda.data.find((t) => t.id === turno.data.id)?.trabajadorNombre, 'Tomas Prueba');
  const confirmed = await request(`/api/turnos/${turno.data.id}/confirmar`, { method: 'POST', cookie: workerSession.cookie });
  assert.equal(confirmed.data.estado, 'CONFIRMADO');
  const cancelled = await request(`/api/turnos/${turno.data.id}/cancelar`, { method: 'POST', cookie: clientSession.cookie });
  assert.equal(cancelled.data.estado, 'CANCELADO');
  await request(`/api/turnos/trabajadores/${worker.rows[0].id}/servicios/${service.data.id}`, { method: 'DELETE', cookie: adminSession.cookie });
  assert.equal((await request('/api/turnos/habilitaciones', { cookie: adminSession.cookie })).data.length, 0);
  await request(`/api/turnos/trabajadores/${worker.rows[0].id}/servicios/${service.data.id}`, { method: 'PUT', cookie: adminSession.cookie });
  console.log(`OK: registro, sesiones, servicio, habilitación, reserva, asignación, confirmación y cancelación (admin ${admin.rows[0].id}).`);
} catch (error) {
  console.error('Falló la verificación del entorno aislado:', error);
  process.exitCode = 1;
} finally {
  if (server.listening) await new Promise((resolve) => server.close(resolve));
  await pool.end();
}
// Los repositorios tienen pools propios; terminar el proceso de prueba tras completar las comprobaciones.
process.exit(process.exitCode ?? 0);
