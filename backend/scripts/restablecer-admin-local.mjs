import 'dotenv/config';
import pg from 'pg';
import { hashPassword } from '../src/modules/auth/auth.crypto.ts';

let target;
try { target = new URL(process.env.DATABASE_URL ?? ''); } catch { throw new Error('DATABASE_URL no está configurada correctamente.'); }
if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(target.hostname) || target.pathname !== '/sentirse_bien_dev') throw new Error('La conexión debe apuntar a la base local sentirse_bien_dev.');
let input = '';
for await (const chunk of process.stdin) input += chunk;
const { email, password, confirmation } = JSON.parse(input);
if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || password.length < 12 || password !== confirmation) throw new Error('Ingresá el correo del administrador y dos contraseñas iguales de al menos 12 caracteres.');
const hash = await hashPassword(password);
const client = new pg.Client({ connectionString: target.toString() });
try {
  await client.connect();
  const result = await client.query('UPDATE public.usuario SET "passwordHash"=$1 WHERE lower(email)=lower($2) AND rol=$3 AND activo=true RETURNING id', [hash, email.trim(), 'ADMIN']);
  if (result.rowCount !== 1) throw new Error('No se encontró un administrador activo con ese correo.');
  console.log('Contraseña del administrador actualizada en sentirse_bien_dev.');
} catch (error) {
  console.error('No se pudo actualizar la contraseña:', error.message);
  process.exitCode = 1;
} finally { await client.end(); }
