import 'dotenv/config';
import { spawn } from 'node:child_process';

const target = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname)) throw new Error('Este comando solo usa PostgreSQL local.');
target.pathname = '/sentirse_bien_dev';
console.log('Iniciando API con PostgreSQL local: sentirse_bien_dev');
const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { env: { ...process.env, DATABASE_URL: target.toString() }, stdio: 'inherit' });
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
child.on('exit', (code, signal) => { if (signal) console.log(`Servidor terminado: ${signal}`); process.exitCode = code ?? (signal ? 1 : 0); });
process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
