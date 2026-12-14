# Sentirse Bien

Proyecto de gestión de un spa. El backend ofrece servicios, usuarios, autenticación y una API de turnos; el frontend incluye pantallas de inicio, acceso, reservas y paneles por rol.

## Requisitos

- Node.js y npm. El entorno comprobado utiliza Node 24 y npm 11; el paquete raíz incluye también una dependencia local de Node. Verifica la versión efectiva con `node --version`.
- PostgreSQL 15 o superior para ejecutar el backend con datos persistentes.

## Instalación y ejecución

Desde la raíz, instala las dependencias de cada parte:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

Configura `backend/.env` con una variable `DATABASE_URL` que apunte a una base PostgreSQL destinada al desarrollo. El archivo contiene credenciales y no debe compartirse ni subirse a Git. Las migraciones y el contrato están en `backend/migrations/` y `backend/src/prisma/`; antes de aplicarlas, comprueba qué base está configurada y su estado. No ejecutes comandos de inicialización sobre una base con datos que quieras conservar.

En terminales separadas:

```bash
npm --prefix backend run dev
npm --prefix frontend run dev
```

La API escucha en `http://localhost:3000`; Vite indica su dirección al arrancar. En desarrollo, Vite redirige `/api` al backend para compartir la cookie de sesión. El acceso, el catálogo, las reservas y los paneles de cliente, trabajador y administración están conectados a la API. Esta configuración de proxy es para desarrollo; en un despliegue debe configurarse el mismo origen para `/api`.

### Base local persistente

La base `sentirse_bien_dev` es la predeterminada en el `backend/.env` local y
tiene las migraciones aplicadas. Para iniciar la API con recarga automática,
ejecutá desde la raíz:

```bash
npm --prefix backend run dev
```

La copia de seguridad local `.env.previous-*` conserva la configuración anterior
y está excluida de Git. La base nueva contiene los servicios de ejemplo de la
maqueta; los datos que se agreguen posteriormente permanecen en PostgreSQL.

Para crear el primer administrador en esta base desde PowerShell, ejecutá:

```powershell
powershell -ExecutionPolicy Bypass -File .\testing\crear-administrador-local.ps1
```

El comando solicita nombre, apellido, correo y una contraseña de al menos 12
caracteres (sin mostrarla); solo crea la cuenta si aún no existe un administrador.
La contraseña se guarda como hash, no en texto plano. El entorno desechable con
datos ficticios se describe en `testing/README.md`.

## API de turnos

Todas estas rutas requieren la cookie de sesión. `GET /api/turnos` lista los turnos propios del cliente o trabajador, o todos para el administrador.

- `PUT /api/turnos/trabajadores/:trabajadorId/servicios/:servicioId`: el administrador habilita un trabajador activo para un servicio activo.
- `GET /api/turnos/habilitaciones` y `DELETE /api/turnos/trabajadores/:trabajadorId/servicios/:servicioId`: consulta y quita habilitaciones con rol administrador; la baja se rechaza si deja turnos activos sin cobertura.
- `POST /api/turnos`: el cliente reserva con `{ "servicioId": 1, "fechaHoraInicio": "2027-01-11T12:00:00Z" }`. Se exige fecha ISO con zona y segundos.
- `POST /api/turnos/:id/asignar`: administrador, con `{ "trabajadorId": 3 }`.
- `POST /api/turnos/:id/confirmar` y `/rechazar`: trabajador asignado; el rechazo devuelve el turno a pendiente.
- `POST /api/turnos/:id/cancelar`: cliente propietario con 24 horas de anticipación, o administrador con `{ "motivo": "..." }`.
- `POST /api/turnos/:id/completar`: trabajador asignado o administrador, tras finalizar un turno confirmado.

La jornada es de lunes a sábado de 9 a 17, hora de Buenos Aires. Se comprueba la capacidad de las reservas pendientes y asignadas según la duración y las habilitaciones. Las mutaciones de turnos usan un bloqueo de PostgreSQL compartido para evitar reservas o asignaciones simultáneas que excedan capacidad.

Al desactivar un trabajador o cambiar su rol, el backend impide el cambio si tiene turnos activos asignados o si quedaría capacidad insuficiente para cubrir las reservas pendientes. Esta comprobación comparte el bloqueo de las operaciones de turnos. La disponibilidad se consulta mediante `GET /api/turnos/disponibilidad?servicioId=...&fecha=AAAA-MM-DD`, con inicios cada 15 minutos en horario de Argentina. Al solicitar la reserva, el servidor vuelve a comprobar la capacidad. Los paneles muestran los turnos según el rol de la sesión.

## Comprobaciones

Desde la raíz:

```bash
npm test
npm run test:unit
npm run test:integration
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix frontend run lint
```

Las pruebas de integración usan repositorios en memoria y puertos locales efímeros, sin modificar PostgreSQL. Consulta [testing/README.md](testing/README.md) para detalles. Para las pruebas de navegador con Playwright, consultá [testing/e2e/README.md](testing/e2e/README.md).

## Componentes visuales y Prisma Studio

Se recuperaron de `feature/frontend-components` botones, tarjetas, campos, selector, modal y tokens visuales en `frontend/src/components/ui/` y `frontend/src/styles/`. El laboratorio de la rama permanece disponible allí; los componentes todavía no forman una interfaz de reservas. Antes de utilizar el modal en flujos reales, hay que completar la gestión y restitución del foco.

La CLI de Prisma Next instalada no muestra un comando `studio`; `npx prisma studio --help` muestra la ayuda general. No se ha confirmado una versión compatible de Studio para este contrato. Como alternativa, se puede usar un cliente PostgreSQL como pgAdmin o DBeaver con una conexión de solo lectura; comprueba el destino y los permisos antes de conectarte. No se ha verificado la conexión desde este proyecto.
