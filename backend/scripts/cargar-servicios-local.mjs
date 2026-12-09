import 'dotenv/config';
import pg from 'pg';

const target = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname)) throw new Error('La conexión configurada no es local.');
target.pathname = '/sentirse_bien_dev';
const services = [
  ['Masaje relajante', 'Un momento para soltar tensiones y volver a vos.', 60, '28000'],
  ['Limpieza facial', 'Un ritual suave para renovar y cuidar tu piel.', 50, '24000'],
  ['Ritual de bienestar', 'Una pausa completa para cuerpo y mente.', 90, '38000'],
];
const client = new pg.Client({ connectionString: target.toString() });
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock($1)', [20261207]);
  for (const [name, description, duration, price] of services) {
    const found = await client.query('SELECT descripcion, "duracionMinutos", precio, activo FROM public.servicio WHERE lower(nombre)=lower($1)', [name]);
    if (found.rowCount) {
      if (found.rowCount !== 1 || found.rows[0].descripcion !== description || found.rows[0].duracionMinutos !== duration || Number(found.rows[0].precio) !== Number(price) || !found.rows[0].activo) throw new Error(`Ya existe un servicio diferente llamado ${name}; no se modificó nada.`);
      console.log(`${name}: ya existe sin cambios.`);
      continue;
    }
    await client.query('INSERT INTO public.servicio (nombre, descripcion, "duracionMinutos", precio) VALUES ($1,$2,$3,$4)', [name, description, duration, price]);
    console.log(`${name}: agregado.`);
  }
  await client.query('COMMIT');
  console.log('Catálogo de ejemplo cargado en sentirse_bien_dev.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('No se cargó el catálogo:', error.message);
  process.exitCode = 1;
} finally { await client.end(); }
