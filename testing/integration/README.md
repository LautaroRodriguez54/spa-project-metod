# Integración

La suite actual vive en `backend/src/tests/` y se ejecuta con
`npm run test:integration` desde la raíz.

| Archivo | Casos | Alcance |
| --- | ---: | --- |
| `auth.test.ts` | 15 | Login, cookie de sesión, cierre de sesión, expiración y permisos. |
| `usuarios.test.ts` | 15 | Registro, trabajadores como usuarios, administración y baja lógica. |
| `servicios.test.ts` | 12 | Consulta pública y CRUD administrativo de servicios. |

Total: 42 casos. Todos usan repositorios en memoria, por lo que no crean, alteran
ni eliminan datos en PostgreSQL.
