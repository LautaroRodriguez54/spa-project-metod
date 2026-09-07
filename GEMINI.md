# Reglas de Trabajo para el Agente - Sentirse Bien

Este documento establece las directivas, principios y restricciones operativas para cualquier agente que trabaje en este repositorio.

---

## 1. Alcance
- El alcance operativo del agente es **exclusivamente** el directorio `backend/`.
- El directorio `frontend/` queda totalmente fuera del alcance y **no debe ser modificado ni alterado**, salvo que una tarea futura lo autorice explícitamente.

---

## 2. Arquitectura y Separación de Responsabilidades
- Respetar rigurosamente la arquitectura en capas actual del backend, organizada por módulos de dominio (`src/modules/{modulo}/`):
  - **Routes** (`*.routes.ts`): Definición y mapeo de rutas y métodos HTTP.
  - **Controllers** (`*.controller.ts`): Manejo del ciclo de solicitud/respuesta HTTP, códigos de estado y delegación.
  - **Validation** (`*.validation.ts`): Parseo, sanitización y validación estricta de payloads y parámetros de entrada.
  - **Services** (`*.service.ts`): Lógica de negocio pura, reglas de dominio y casos de uso.
  - **Repositories** (`*.repository.ts`): Interfaces de acceso a datos y sus implementaciones concretas.
- Mantener la abstracción de repositorios mediante interfaces TypeScript (`ServicioRepository`, `UsuarioRepository`) y preservar la posibilidad de utilizar implementaciones en memoria (`Memory...Repository`) para testing desacoplado de la base de datos.

---

## 3. Base de Datos y Persistencia
- No modificar el esquema de datos de Prisma (`src/prisma/contract.prisma`), los contratos generados (`contract.json`, `contract.d.ts`) ni las migraciones (`migrations/`) sin autorización explícita.
- No ejecutar comandos que apliquen migraciones a la base de datos sin autorización explícita.
- No cambiar de ORM ni migrar fuera de Prisma Next (`@prisma/orm-postgres` / Prisma 8) por iniciativa propia.

---

## 4. Gestión de Dependencias
- No agregar dependencias nuevas si no son estrictamente necesarias.
- Antes de incorporar cualquier dependencia relevante, explicar en detalle por qué es necesaria y qué alternativas nativas o existentes en el proyecto fueron evaluadas y descartadas.

---

## 5. Contratos de API
- No modificar ni eliminar endpoints existentes sin una justificación clara.
- Mantener compatibilidad con los contratos y formatos de payload existentes, salvo que la tarea solicite explícitamente modificarlos.

---

## 6. Seguridad y Manejo de Secretos
- Nunca exponer el campo `passwordHash` en respuestas HTTP, DTOs, logs o mensajes.
- Nunca modificar, imprimir ni filtrar credenciales o cadenas de conexión contenidas en archivos `.env` (como `DATABASE_URL`).
- Nunca incluir secretos, claves o credenciales en código, commits o respuestas dirigidas al usuario.
- No modificar el archivo `.env`.

---

## 7. Metodología de Desarrollo
- Antes de implementar cualquier tarea, inspeccionar detalladamente el código y los módulos relacionados.
- Para tareas no triviales, explicar y consensuar primero el plan de implementación.
- Realizar cambios pequeños, atómicos y coherentes con la consigna asignada.
- Evitar refactorizaciones oportunistas o modificaciones que no guarden relación directa con la tarea.

---

## 8. Testing y Calidad
- Cada cambio funcional debe incluir o actualizar tests cuando corresponda en `src/tests/`.
- Ejecutar siempre `npm test` en `backend/` después de implementar cambios.
- No considerar una tarea como terminada si los tests existentes fallan.
- Queda estrictamente prohibido modificar o relajar tests existentes únicamente para hacer que una implementación incorrecta pase.

---

## 9. Operaciones de Git
- No realizar commits automáticamente.
- No hacer push a repositorios remotos.
- No cambiar de rama (`git switch` / `git checkout`).
- No ejecutar comandos destructivos de Git (como `git reset --hard`, `git clean`, etc.).
- Al finalizar una tarea, informar los archivos modificados y presentar el resultado de `git diff`.

---

## 10. Procedimiento ante Cambios de Alto Impacto
Si una tarea requiere:
- Cambiar la arquitectura o el diseño en capas,
- Modificar el esquema de base de datos (`contract.prisma`),
- Modificar o crear migraciones de base de datos,
- Cambiar Prisma o la capa de persistencia,
- Introducir una dependencia externa importante,
- Cambiar contratos o formatos de API existentes,
- Eliminar funcionalidad existente,
- Modificar cualquier archivo dentro de `frontend/`,

**el agente debe detenerse y solicitar confirmación explícita al usuario antes de realizar esos cambios.**

---

## 11. Estado Actual y Línea Base del Proyecto
- La suite de tests actual del backend se ubica en `src/tests/` y consta de **12 tests** (7 en `servicios.test.ts` y 5 en `usuarios.test.ts`).
- Los **12 tests pasan exitosamente** actualmente.
- El script `npm test` compila primero TypeScript (`tsc`) y posteriormente corre los tests con el runner nativo de Node.js (`node --test`).
- Esta situación representa la línea base funcional verificada del proyecto a partir de la cual deben desarrollarse las tareas futuras.
