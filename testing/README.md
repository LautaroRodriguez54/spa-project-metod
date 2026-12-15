# Testing de Sentirse Bien

## Entorno aislado con PostgreSQL (Windows)

Con Node, las dependencias instaladas y PostgreSQL 15 o posterior instalado,
ejecutá desde PowerShell en la raíz del repositorio:

```powershell
& .\testing\entorno-aislado.ps1 -Mantener -ApiPort 3001 -FrontendPort 5174
```

Se crea una instancia PostgreSQL nueva en un directorio temporal y se usa
exclusivamente `127.0.0.1:55443/spa_aislado`. El script aplica las migraciones,
verifica el contrato y prueba la API con datos ficticios. Luego inicia la API en
`127.0.0.1:3001` y el frontend en `127.0.0.1:5174`, siempre que esos puertos
estén libres. Presioná Enter en esa terminal para detener los tres servicios.
Sin `-Mantener` ejecuta la verificación y termina. El frontend conecta acceso y
registro, catálogo, reservas y paneles a la API mediante el proxy de Vite.

Las cuentas de prueba son `admin@example.test`, `trabajador@example.test` y
`cliente@example.test`, con contraseña `SoloPrueba123!`. Solo existen en esta
instancia temporal. El script muestra el directorio creado; tras detenerse,
se conservan allí los archivos temporales para inspección. Se puede indicar otra
carpeta para PostgreSQL mediante `-PostgresBin` y otra carpeta temporal mediante
`-TemporaryRoot`.

**Migraciones:** se agregó una transición explícita entre `363bf...` y `362d...`.
La diferencia corresponde al codec de dos fechas de sesión, sin cambios físicos
en PostgreSQL. La cadena completa se probó desde una base vacía y se verificó con
`prisma db verify`. No apunta a la base persistente.

Esta carpeta reúne la documentación, fixtures y pruebas transversales del proyecto.
No usa la base de datos configurada en `backend/.env`: las pruebas de integración
actuales inyectan repositorios en memoria.

## Comandos

Ejecutar desde la raíz del repositorio:

```bash
npm test
npm run test:unit
npm run test:integration
npm run test:e2e
```

- `test:unit`: pruebas aisladas, sin PostgreSQL, de autenticación, servicios del frontend, filtros y presentación de errores.
- `test:integration`: pruebas HTTP de autenticación, usuarios, servicios y turnos. Levantan un servidor local efímero y usan repositorios en memoria.
- `test:e2e`: inicia una base y servidores temporales, y ejecuta los recorridos de Playwright. Consultá [e2e/README.md](e2e/README.md) para los requisitos.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `unit/` | Pruebas puras y rápidas. |
| `integration/` | Inventario de la suite de API existente. El código se mantiene temporalmente en `backend/src/tests/` para no alterar sus importaciones ni su salida compilada. |
| `e2e/` | Punto de entrada y guía para Playwright. |
| `fixtures/` | Datos sintéticos reutilizables; nunca credenciales ni datos reales. |

## Cobertura actual y siguiente paso

La integración cubre autenticación/sesiones, autorización por roles, usuarios,
servicios y validaciones de las rutas de turnos. Las reglas puras de turnos se
prueban en `backend/src/tests/turnos-reglas.test.ts`.

Para probar la persistencia y concurrencia con PostgreSQL, crea una base local
**vacía y descartable** llamada `sentirse_bien_test_aislada`, configura
`TURNOS_TEST_DATABASE_URL` con su URL y ejecuta `npm --prefix backend run test:postgres`.
La prueba crea tablas y datos de ejemplo; no la apuntes a una base real. Si no se
configura la variable, la prueba se omite. Cada ejecución necesita una base vacía.
