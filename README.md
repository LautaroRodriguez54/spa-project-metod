# Sentirse Bien

Aplicación de gestión de un spa. Permite consultar servicios, solicitar turnos y gestionarlos desde paneles para clientes, profesionales y administradores. El frontend usa React y Vite; la API usa Express, TypeScript, PostgreSQL y Prisma Next.

## Requisitos e instalación

Para el entorno local se necesita Node.js 24, npm y PostgreSQL 15 o posterior. El script de demostración está preparado para Windows y busca PostgreSQL 18 en `C:\Program Files\PostgreSQL\18\bin`; se puede indicar otra carpeta como explica la guía de pruebas.

Desde la raíz del proyecto:

```powershell
npm install
npm --prefix backend install
npm --prefix frontend install
npx playwright install chromium
```

La última línea prepara el navegador para pruebas E2E. No es necesaria para usar la aplicación manualmente.

## Demostración con datos ficticios

La forma más sencilla de presentar el proyecto es iniciar el entorno aislado:

```powershell
& .\testing\entorno-aislado.ps1 -Mantener -ApiPort 3001 -FrontendPort 5174
```

El script crea una instancia PostgreSQL temporal, aplica y verifica las migraciones, carga datos ficticios y levanta la API y el frontend. Cuando indique que está listo, abrí http://127.0.0.1:5174/ y dejá abierta la terminal. Para detenerlo, volvé a esa terminal y presioná Enter. Se conservan los archivos de esa instancia temporal para diagnóstico.

| Rol | Correo de prueba | Contraseña |
| --- | --- | --- |
| Cliente | cliente@example.test | SoloPrueba123! |
| Administrador | admin@example.test | SoloPrueba123! |
| Trabajador | trabajador@example.test | SoloPrueba123! |

Estas cuentas solo pertenecen a la instancia temporal. El script incluye el servicio «Masaje de prueba», profesionales y un turno de ejemplo cancelado. Para presentar el circuito, ingresá como cliente y solicitá un turno; como administrador, asigná a un profesional disponible; como trabajador, confirmá o rechazá la asignación; finalmente volvé a Mis turnos con el cliente para consultar o cancelar.

La instancia también crea tres opiniones ficticias identificadas como ejemplos y un turno completado del cliente de prueba para que se pueda publicar una opinión desde Mis turnos. El administrador puede ocultar o volver a mostrar las opiniones en su panel. Si la base no tiene opiniones visibles, el inicio muestra tarjetas ficticias identificadas como tales sin guardarlas en la base.

La instancia usa los puertos locales 55443, 3001 y 5174. Si están ocupados, detené el entorno de pruebas que los está usando antes de continuar. No modifica la base configurada en `backend/.env`.

## Resumen de opiniones con IA

El administrador puede generar un resumen orientativo de hasta 50 opiniones con **Gemma 3 4B** mediante Ollama, y consultar los textos analizados. La función procesa los textos localmente y puede cometer errores; revisá las opiniones originales. Para preparar el modelo, la muestra externa de demostración y conocer sus limitaciones, consultá [analisis-ia/README.md](analisis-ia/README.md).

## Base local persistente

La instalación local existente usa `sentirse_bien_dev`. Configurá `DATABASE_URL` en `backend/.env` con las credenciales de PostgreSQL local; nunca compartas ese archivo. El esquema y las migraciones están en `backend/src/prisma/` y `backend/migrations/`. Para una instalación nueva, creá una base vacía y aplicá las migraciones con Prisma Next después de verificar el destino; no vuelvas a inicializar una base con datos que quieras conservar. La configuración de cada máquina puede diferir de la base local usada durante el desarrollo.

Para una base recién creada y vacía, desde la carpeta `backend`, reemplazá la URL por la de esa base y ejecutá:

```powershell
npx prisma db migrate --db 'postgresql://USUARIO:CLAVE@localhost:5432/BASE_VACIA' --yes
npx prisma db verify --db 'postgresql://USUARIO:CLAVE@localhost:5432/BASE_VACIA'
```

La URL contiene credenciales: no la compartas ni la incluyas en el repositorio. Estos comandos modifican y verifican exclusivamente la base indicada en la URL.

Para iniciar la aplicación conectada a la base configurada, abrí dos terminales en la raíz:

```powershell
npm --prefix backend run dev
```

```powershell
npm --prefix frontend run dev
```

La API usa el puerto 3000 por defecto y Vite muestra la dirección del frontend. En desarrollo, Vite redirige `/api` a la API. Las operaciones hechas en esta modalidad persisten en la base configurada.

El primer administrador se puede crear con `powershell -ExecutionPolicy Bypass -File .\testing\crear-administrador-local.ps1`. El comando solicita los datos y una contraseña sin mostrarla, y está diseñado específicamente para la base local `sentirse_bien_dev`; rechaza la creación si ya existe un administrador. El catálogo de ejemplo puede cargarse desde la carpeta `backend` con `node --import tsx scripts/cargar-servicios-local.mjs`; este comando también apunta específicamente a `sentirse_bien_dev`, agrega tres servicios si no existen y detiene la operación si encuentra un servicio incompatible. Estos comandos modifican esa base; usalos solo cuando corresponda.

## Reglas de negocio

- Las reservas se solicitan desde siete días hasta un mes calendario de anticipación, en hora de Argentina. La atención es de lunes a sábado, de 9:00 a 17:00.
- La disponibilidad ofrece inicios cada 15 minutos y considera la duración del servicio y las habilitaciones del equipo. La API verifica nuevamente la capacidad al reservar o asignar.
- La reserva comienza pendiente de asignación. El administrador selecciona un profesional disponible; el profesional confirma o rechaza. Si rechaza, vuelve a quedar pendiente.
- El cliente puede cancelar su turno hasta 24 horas antes. El administrador puede cancelarlo indicando un motivo; el trabajador rechaza una asignación pendiente.
- Un trabajador es un usuario con rol TRABAJADOR. Los turnos asignados a un mismo trabajador no se superponen. Un turno confirmado puede marcarse completado después de su finalización.
- Cada cliente puede publicar una opinión con puntuación de 1 a 5 y comentario por cada turno propio completado. El administrador puede ocultarla o volver a mostrarla; las opiniones visibles aparecen en el inicio.

## Pruebas

```powershell
npm test
npm --prefix frontend run build
npm --prefix frontend run lint
npm run test:e2e
```

`npm test` ejecuta pruebas unitarias y de API con repositorios en memoria. `test:e2e` inicia un PostgreSQL y servidores aislados y ejecuta Playwright; no usa `sentirse_bien_dev`. Consultá [testing/README.md](testing/README.md) y [testing/e2e/README.md](testing/e2e/README.md) para requisitos, ejecución visible y cobertura.

## API y acceso

El catálogo y la disponibilidad son públicos. Las acciones de turnos y los datos de usuarios requieren sesión, salvo el registro público de clientes. Un cliente consulta sus turnos, el trabajador los asignados y el administrador los gestiona todos. `GET /api/turnos/:id/trabajadores-disponibles` está reservado al administrador.

`GET /api/opiniones` lista opiniones visibles; `GET /api/opiniones/mias` y `POST /api/opiniones` permiten al cliente consultar y publicar sus opiniones. `GET /api/opiniones/administracion` y `PATCH /api/opiniones/:id/visibilidad` son exclusivos del administrador. La nueva tabla requiere aplicar la migración de opiniones antes de usar la funcionalidad en una base existente; probala primero en el entorno aislado y verificá el destino antes de aplicarla a una base persistente.

La aplicación usa cookies de sesión y, en desarrollo, frontend y API comparten origen a través del proxy de Vite. Para un despliegue externo hay que configurar el mismo origen para `/api` y revisar las condiciones de seguridad del entorno.

Los colores, espacios y las dos familias tipográficas están centralizados en `frontend/src/styles/tokens.css`. Para explorar la base, usá el visor PostgreSQL que tengas configurado, comprobando siempre a qué base te conectás.
