import 'dotenv/config';
import { createServer } from 'node:http';
import { once } from 'node:events';

const target = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname)) throw new Error('Este comando solo usa PostgreSQL local.');
target.pathname = '/sentirse_bien_dev';
process.env.DATABASE_URL = target.toString();
const { createApp } = await import('../src/app.ts');
const server = createServer(createApp());
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('No se pudo iniciar la API.');
  const response = await fetch(`http://127.0.0.1:${addr.port}/api/servicios`);
  if (!response.ok) throw new Error(`La consulta de servicios devolvió HTTP ${response.status}.`);
  const services = await response.json();
  if (!Array.isArray(services)) throw new Error('Respuesta de servicios inesperada.');
  console.log(`API conectada a sentirse_bien_dev; servicios activos: ${services.length}.`);
} catch (error) {
  console.error('No se pudo verificar la base local:', error);
  process.exitCode = 1;
} finally {
  if (server.listening) await new Promise((resolve) => server.close(resolve));
}
process.exit(process.exitCode ?? 0);
