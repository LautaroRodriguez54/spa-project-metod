import 'dotenv/config';
import pg from 'pg';
import { spawnSync } from 'node:child_process';

// Esta herramienta solo crea una base nueva local y jamás reemplaza una existente.
const original = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '::1'].includes(original.hostname)) throw new Error('La conexión configurada no es local; se cancela la operación.');
const maintenance = new URL(original); maintenance.pathname = '/postgres';
const target = new URL(original); target.pathname = '/sentirse_bien_dev';
const client = new pg.Client({ connectionString: maintenance.toString() });
let created = false;
try {
  await client.connect();
  const result = await client.query("SELECT current_user AS usuario, current_setting('server_version') AS version, (SELECT rolcreatedb OR rolsuper FROM pg_roles WHERE rolname = current_user) AS puede_crear, EXISTS(SELECT 1 FROM pg_database WHERE datname = 'sentirse_bien_dev') AS nombre_ocupado");
  console.log(JSON.stringify(result.rows[0]));
  if (process.argv.includes('--check')) process.exitCode = 0;
  else {
    if (result.rows[0].nombre_ocupado) throw new Error('La base sentirse_bien_dev ya existe; no se modifica.');
    if (!result.rows[0].puede_crear) throw new Error('El usuario configurado no tiene permiso para crear bases.');
    await client.query('CREATE DATABASE sentirse_bien_dev');
    created = true;
    console.log('Base nueva creada: sentirse_bien_dev.');
  }
} finally { await client.end(); }

if (created) {
  for (const args of [['prisma', 'db', 'migrate', '--yes'], ['prisma', 'db', 'verify']]) {
    const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    const result = spawnSync(command, args, { env: { ...process.env, DATABASE_URL: target.toString() }, stdio: 'inherit', shell: process.platform === 'win32' });
    if (result.status !== 0) throw new Error('La base nueva se creó, pero falló la migración o verificación. Se dejó intacta para inspección; no se cambió .env.');
  }
  console.log('Migraciones aplicadas y contrato verificado. El archivo .env no fue modificado.');
}
