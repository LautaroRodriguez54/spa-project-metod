import { createApp } from './app.js';

const PORT = Number(process.env['PORT'] ?? 3000);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT debe ser un puerto válido entre 1 y 65535.');
const app = createApp();

app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});
