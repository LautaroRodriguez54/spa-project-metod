import 'dotenv/config';
import pg from 'pg';
import { hashPassword } from '../src/modules/auth/auth.crypto.ts';

const target = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname)) throw new Error('La conexión configurada no es local.');
target.pathname = '/sentirse_bien_dev';
let text = '';
for await (const chunk of process.stdin) text += chunk;
const { nombre, apellido, email, password } = JSON.parse(text);
if (typeof nombre !== 'string' || !nombre.trim() || typeof apellido !== 'string' || !apellido.trim() || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof password !== 'string' || password.length < 12) throw new Error('Datos inválidos: nombre, apellido, email y contraseña de al menos 12 caracteres son obligatorios.');
const client = new pg.Client({ connectionString: target.toString() });
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock($1)', [20261207]);
  const admins = await client.query("SELECT EXISTS(SELECT 1 FROM public.usuario WHERE rol='ADMIN') AS existe");
  if (admins.rows[0].existe) throw new Error('Ya existe un administrador; este comando solo crea el primero.');
  const normalizedEmail = email.trim().toLowerCase();
  const duplicate = await client.query('SELECT EXISTS(SELECT 1 FROM public.usuario WHERE lower(email)=lower($1)) AS existe', [normalizedEmail]);
  if (duplicate.rows[0].existe) throw new Error('Ya existe una cuenta con ese email.');
  const hash = await hashPassword(password);
  await client.query('INSERT INTO public.usuario (nombre, apellido, email, "passwordHash", rol) VALUES ($1,$2,$3,$4,$5)', [nombre.trim(), apellido.trim(), normalizedEmail, hash, 'ADMIN']);
  await client.query('COMMIT');
  console.log('Primer administrador creado en sentirse_bien_dev.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('No se creó el administrador:', error.message);
  process.exitCode = 1;
} finally { await client.end(); }
