# Avances

El [backlog completo](planificacion.md) reconoce la base existente y organiza el trabajo restante. Las tareas asignadas todavía no acreditan implementación funcional. El [Project](https://github.com/orgs/FSI-2026C/projects/2) reúne su seguimiento; los PR y commits deben conservar la autoría real.

## Base preparada

- Django/DRF y React/Vite/TypeScript/Tailwind, con una página que consulta la disponibilidad del backend y PostgreSQL.
- Lockfiles, esquema OpenAPI de estado y tipos TypeScript generados.
- Ruff, ESLint, Prettier, hooks, primeras pruebas, CI y configuración de tres servicios en Compose.
- Arquitectura editable, diccionario lógico, catálogo PCGE y planificación completa: 16 tarjetas principales y 61 subtareas con encargado y complejidad.

## Verificaciones locales registradas de la base inicial (Camila, PR #99)

| Comprobación                                             | Resultado                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Lockfiles y contrato inicial (`TT01.1`)                  | Verificados (`backend/uv.lock`, `frontend/package-lock.json`, `openapi.yaml` y `esquema.d.ts` sincronizados) |
| Ruff, formato Python y Prettier                          | Aprobados                                                                                                     |
| ESLint y tipos TypeScript                                | Aprobados                                                                                                     |
| `manage.py check`                                        | Sin problemas detectados                                                                                      |
| `makemigrations --check --dry-run`                       | Sin cambios pendientes; historial comprobado sobre PostgreSQL 17                                              |
| Exportación OpenAPI con validación y generación de tipos | Aprobada (`git diff --exit-code` limpio)                                                                      |
| Prueba Django de fallo de conexión sin detalles internos | Aprobada                                                                                                      |
| Suite completa Django con PostgreSQL                     | Aprobada localmente sobre PostgreSQL 17 en Docker (`Ran 2 tests - OK`)                                        |
| Pruebas frontend                                         | Dos pruebas aprobadas (`Vitest`)                                                                              |
| Build frontend                                           | Aprobado (`vite build`)                                                                                       |
| Configuración Compose (`TT01.3`)                         | Válida; construcción y arranque comprobados (`db`, `backend` y `frontend` en `Healthy`; `200 OK` en web/API)  |
| Arquitectura LaTeX                                       | PDF compilado en 25 páginas                                                                                   |

## Publicación y verificación remota

- Base inicial publicada en `1ed7911`; corrección del contrato en `f28eb91`.
- [CI de la corrección](https://github.com/FSI-2026C/plan_contable_y_presupuestos/actions/runs/42893325997): backend y frontend aprobados. El backend ejecutó sus pruebas sobre PostgreSQL en GitHub Actions.
- [Projects](https://github.com/orgs/FSI-2026C/projects/2): 16 tarjetas principales, 61 subtareas y 27 dependencias. Las estimaciones corresponden a las subtareas, para evitar duplicar su esfuerzo en las tarjetas principales.
- 43 subtareas tienen cuenta asignada; las 18 de Diego y Alejandra conservan su nombre y la etiqueta cuenta-pendiente hasta poder vincular sus cuentas.

La primera ejecución detectó una etiqueta OpenAPI inferida distinta entre entornos. Se fijó explícitamente `estructura_contable` y se comprobó la misma salida con DEBUG activado y desactivado. La carga del backlog no marca ninguna funcionalidad de negocio como terminada.

## Estado funcional del incremento

El portal y su administracion, la API de centros y las cabeceras BOR estan integrados en develop. Las pruebas de #101, #102 y #103 amplian presupuestos, sesion, aislamiento y medicion de consultas. Los conteos de dos pruebas de la tabla anterior corresponden a la base inicial, no a la suite actual.

La correccion de #100/#104 incorpora cuentas persistidas y su servicio de alta (HU02.1, asumida por Sandra), la relacion cuenta-centro con FK, recarga de datos reales y una carga demo con ancestros PCGE y cuatro cuentas. La imagen backend incluye el CSV. La API/formulario de alta de cuentas, el mantenimiento visual de centros, las asignaciones y las transiciones presupuestarias siguen en sus tareas correspondientes. No se ha demostrado comunicacion real entre los tres modulos.

El registro de #99 se trae a develop conservando la evidencia de Camila; no se repite su afirmacion de arranque como prueba de la imagen modificada en este incremento.

Cada avance debe registrar resultado, autor real, PR/commit, criterio comprobado y evidencia de ejecución. La autoría de la configuración inicial no se distribuye entre los ocho integrantes. El `.env` local contiene secretos propios, está ignorado por Git y cada clon debe configurar el suyo.
