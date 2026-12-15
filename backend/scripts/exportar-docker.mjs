import 'dotenv/config';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

let url;
try { url = new URL(process.env.DATABASE_URL ?? ''); } catch { throw new Error('DATABASE_URL no está configurada en backend/.env.'); }
if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname) || url.pathname !== '/sentirse_bien_dev') throw new Error('La conexión debe apuntar a sentirse_bien_dev en PostgreSQL local.');
const destination = fileURLToPath(new URL('../../docker/datos/01-sentirse-bien.sql', import.meta.url));
const temporary = destination + '.tmp';
await mkdir(dirname(destination), { recursive: true });
const executable = process.env.PG_DUMP_PATH || 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe';
const env = { ...process.env, PGHOST: url.hostname.replace(/^\[|\]$/g, ''), PGPORT: url.port || '5432', PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: 'sentirse_bien_dev' };
delete env.DATABASE_URL;
const child = spawn(executable, ['--no-owner', '--no-privileges', '--exclude-table-data=public.sesion', '--encoding=UTF8'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let errors = '';
child.stderr.on('data', chunk => { errors += chunk; });
const exited = new Promise((resolve, reject) => { child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(`pg_dump terminó con código ${code}: ${errors}`))); });
try {
  await Promise.all([pipeline(child.stdout, createWriteStream(temporary, { flags: 'w' })), exited]);
  await rename(temporary, destination);
  console.log('Copia creada en docker/datos/01-sentirse-bien.sql; no incluye sesiones.');
} catch (error) { await unlink(temporary).catch(() => {}); throw error; }
