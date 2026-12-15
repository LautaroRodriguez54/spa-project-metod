import { writeFile } from 'node:fs/promises';

const configured = process.env.RENDER_API_URL;
let url;
try { url = new URL(configured ?? ''); } catch { throw new Error('Configurá RENDER_API_URL con la dirección HTTPS de la API en Render.'); }
if (url.protocol !== 'https:' || !url.hostname.endsWith('.onrender.com') || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) {
  throw new Error('RENDER_API_URL debe ser el origen HTTPS de un servicio onrender.com, sin ruta ni credenciales.');
}
await writeFile(new URL('../frontend/dist/_redirects', import.meta.url), `/api/* ${url.origin}/api/:splat 200\n/* /index.html 200\n`);
console.log('Reglas de conexión con la API preparadas.');
