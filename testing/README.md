# Testing de Sentirse Bien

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

- `test:unit`: pruebas aisladas, sin HTTP ni PostgreSQL.
- `test:integration`: las 42 pruebas HTTP existentes de autenticación, usuarios y
  servicios. Levantan un servidor local efímero y usan repositorios en memoria.
- `test:e2e`: verifica si Playwright está instalado. No se incorporó todavía porque
  el frontend activo sigue siendo la plantilla inicial de Vite y no hay un flujo de
  usuario real que automatizar.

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
