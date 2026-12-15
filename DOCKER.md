# Sentirse Bien con Docker y una copia de datos

Esta opción inicia PostgreSQL, la API y el frontend en contenedores. La base en Docker es una copia independiente; los cambios en ella no se reflejan en la base original.

## Preparar la copia en la computadora de origen

En Windows, con PostgreSQL 18 y `backend/.env` apuntando a `sentirse_bien_dev` local:

```powershell
cd backend
node scripts/exportar-docker.mjs
cd ..
```

El archivo `docker/datos/01-sentirse-bien.sql` contiene datos de usuarios, reservas, servicios y hashes de contraseñas, incluido el administrador; no contiene sesiones. Está excluido de Git y del contexto de construcción Docker. Compartilo solo por un canal privado con una persona autorizada; esa persona tendrá una copia de las cuentas y contraseñas existentes. El proyecto y la copia deben enviarse por separado. Para otra versión o ubicación de pg_dump, establecer `PG_DUMP_PATH` con su ruta absoluta.

## Iniciar en la otra computadora

Instalar e iniciar Docker Desktop con contenedores Linux. Descargar el repositorio con estos archivos de Docker y colocar la copia recibida exactamente en `docker/datos/01-sentirse-bien.sql`. Desde la raíz:

```powershell
docker compose -p sentirse-bien-copia up -d --build
```

La primera vez descarga imágenes y dependencias. Abrir http://127.0.0.1:5175/. El puerto se expone solo en la computadora local. Los usuarios y contraseñas son los de la copia; se necesita iniciar sesión de nuevo.

Para detener sin borrar datos:

```powershell
docker compose -p sentirse-bien-copia down
```

Docker guarda la base en un volumen. La importación ocurre solo al crear ese volumen por primera vez. Sustituir el archivo SQL no actualiza un volumen existente: para obtener otra copia nueva, usar otro nombre de proyecto de Compose o planificar una restauración explícita. No usar `down -v` si se quieren conservar los datos del volumen.

El resumen guardado de demostración funciona sin Ollama. Para generar un resumen nuevo, iniciá el perfil opcional de IA y descargá Gemma dentro del contenedor: El contenedor del frontend usa el servidor de desarrollo Vite, apropiado para la demostración local, no para publicarlo en internet.


```powershell
docker compose -p sentirse-bien-copia --profile ia up -d --build
docker compose -p sentirse-bien-copia --profile ia exec ollama ollama pull gemma3:4b
```

La descarga del modelo y de las imágenes requiere conexión y varios GB de espacio. El modelo queda en un volumen local y se puede usar sin descargarlo nuevamente. La inferencia usa CPU salvo configuración adicional de GPU y puede ser lenta; depende de la memoria disponible. Para detener también Ollama usá `docker compose -p sentirse-bien-copia --profile ia down` sin `-v`.

Para analizar las opiniones de Booking se necesita `docker/booking/booking-muestra.json`. La muestra no está en Git ni se distribuye automáticamente; revisar sus condiciones de uso antes de compartirla. Si no está presente, la opción Booking informará el error; las opiniones propias y el resumen guardado siguen disponibles. En la computadora de origen puede copiarse desde `analisis-ia/datos-locales/booking-muestra.json` a esa ruta. Ver la guía `analisis-ia/README.md`.
