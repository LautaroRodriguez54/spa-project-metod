# Pruebas E2E con Playwright

Los recorridos usan Chromium y un PostgreSQL temporal creado para la ejecución.
No usan `backend/.env` ni la base persistente. El script inicia sus propios
servidores y rechaza puertos ocupados; no reutiliza aplicaciones existentes.

## Preparación (Windows)

Instalá Node y PostgreSQL (15 o superior). Desde la raíz del proyecto:

```powershell
npm install
npm --prefix backend install
npm --prefix frontend install
npx playwright install chromium
```

El script busca PostgreSQL en `C:\Program Files\PostgreSQL\18\bin`. Si está
en otra carpeta, podés ejecutar directamente:

```powershell
& .\testing\entorno-aislado.ps1 -E2E -PostgresBin 'C:\ruta\a\PostgreSQL\bin'
```

## Ejecución

```powershell
npm run test:e2e
```

Para mostrar la ejecución paso a paso en Chromium con Playwright Inspector, en
PowerShell ejecutá:

```powershell
$env:PWDEBUG = '1'
npm run test:e2e
Remove-Item Env:PWDEBUG
```

El Inspector pausa el recorrido; usá el botón verde para continuar o los controles
para avanzar una acción a la vez. El entorno se levanta por sí solo: no abras otra
instancia en esos puertos. Si interrumpís el comando antes de la última línea,
ejecutá `Remove-Item Env:PWDEBUG` para volver al modo sin ventana.

Se crea una instancia nueva en una carpeta temporal, se aplican y verifican las
migraciones, se cargan datos ficticios y se ejecutan los recorridos. Se requieren
libres los puertos locales **55443** (PostgreSQL), **3001** (API) y **5174**
(frontend). Al finalizar, incluso ante un error, el script intenta detener los
procesos que inició y muestra la carpeta temporal, que se conserva para diagnóstico.
Los resultados de fallos se guardan en `test-results/` y están excluidos de Git.

Los casos incluyen registro, reserva del cliente, asignación del administrador,
rechazo y confirmación del trabajador, cancelación, permisos y sesión vencida.
También verifican filtros, navegación con teclado, vista móvil y un error de servidor.
Se ejercita la publicación de una opinión de un turno completado y su ocultación y restauración desde administración.
Usan cuentas ficticias de la instancia temporal. Las pruebas son secuenciales y
cada ejecución parte de una base nueva. Para repetirlas, ejecutá el mismo comando.
