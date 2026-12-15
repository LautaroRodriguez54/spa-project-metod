# Preparación del despliegue académico

Propuesta: frontend React/Vite en Netlify, API Node/Express en Render y PostgreSQL separado de la base local. Usar exclusivamente datos ficticios y una base nueva.

## Puntos a preparar

1. En Netlify, configurar la carpeta base `frontend`, el comando `npm run build` y el directorio de publicación `dist`. Definir una regla de proxy `/api/*` hacia la URL HTTPS real de la API, antes de cualquier regla de navegación. Mantener las solicitudes bajo el origen del frontend para las cookies de sesión.
2. En Render, configurar la API con Node compatible con el proyecto, instalación y compilación del backend, `NODE_ENV=production` y `DATABASE_URL` como secreto. No subir credenciales a Git. El servidor usa el puerto proporcionado por `PORT`.
3. Crear una base vacía independiente. Aplicar y verificar las migraciones apuntando expresamente a esa base, y preparar por separado el administrador y los datos ficticios; los scripts locales actuales no están diseñados para una base remota. No copiar la base local sin una decisión explícita.
4. Verificar que el proceso publicado tenga acceso a los archivos compartidos requeridos por la aplicación, especialmente `frontend/src/opiniones-ejemplo.json`, y comprobar inicio de sesión, cookies seguras, reglas por rol, reservas y opiniones mediante HTTPS.
5. El resumen ficticio guardado se incluye en el frontend. La generación con Gemma usa Ollama local al servidor de la API y no funcionará en Render sin configurar otro servicio. La muestra Booking está excluida de Git; su instantánea derivada requiere aclarar su licencia antes de publicarla.

## Límites de la opción gratuita

Consultar condiciones vigentes: https://render.com/docs/free. En el momento de preparar esta guía, el servicio gratuito se suspende tras 15 minutos sin solicitudes y puede tardar alrededor de un minuto en reactivarse. La base Postgres gratuita caduca tras 30 días y no incluye copias automáticas. Revisar límites y condiciones de Netlify antes de crear los servicios.

Esta guía es un plan: no crea servicios, no aplica migraciones y no publica el sitio.
