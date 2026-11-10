# Avances

El [backlog completo](planificacion.md) reconoce la base existente y organiza el trabajo restante. Las tareas asignadas todavía no acreditan implementación funcional. El [Project](https://github.com/orgs/FSI-2026C/projects/2) reúne su seguimiento; los PR y commits deben conservar la autoría real.

## Base preparada

- Django/DRF y React/Vite/TypeScript/Tailwind, con una página que consulta la disponibilidad del backend y PostgreSQL.
- Lockfiles, esquema OpenAPI de estado y tipos TypeScript generados.
- Ruff, ESLint, Prettier, hooks, primeras pruebas, CI y configuración de tres servicios en Compose.
- Arquitectura editable, diccionario lógico, catálogo PCGE y planificación completa: 16 tarjetas principales y 61 subtareas con encargado y complejidad.

## Verificaciones locales registradas

| Comprobación                                             | Resultado                                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Ruff, formato Python y Prettier                          | Aprobados                                                                                                                 |
| ESLint y tipos TypeScript                                | Aprobados                                                                                                                 |
| `manage.py check`                                        | Sin problemas detectados                                                                                                  |
| `makemigrations --check --dry-run`                       | Sin cambios; historial de BD no comprobado por falta de conexión                                                          |
| Exportación OpenAPI con validación y generación de tipos | Aprobada                                                                                                                  |
| Prueba Django de fallo de conexión sin detalles internos | Aprobada                                                                                                                  |
| Suite completa Django con PostgreSQL                     | Bloqueada localmente por restricciones de conexiones/sockets; requiere ejecución en CI o entorno con PostgreSQL accesible |
| Pruebas frontend                                         | Dos pruebas aprobadas                                                                                                     |
| Build frontend                                           | Aprobado                                                                                                                  |
| Configuración Compose                                    | Válida; construcción y arranque de los contenedores pendientes de comprobar                                               |
| Arquitectura LaTeX                                       | PDF compilado en 25 páginas                                                                                               |

El commit y la carga del backlog están autorizados. El resultado remoto se consulta en el repositorio, Actions y Projects; una configuración preparada no se presenta como una ejecución remota aprobada.

## Trabajo funcional pendiente

El arranque todavía no contiene modelos ni CRUD contables. Los contratos de cuentas, centros y presupuestos son parte del diseño. No se ha demostrado comunicación real entre los tres módulos.

Cada avance debe registrar resultado, autor real, PR/commit, criterio comprobado y evidencia de ejecución. La autoría de la configuración inicial no se distribuye entre los ocho integrantes. El `.env` local contiene secretos propios, está ignorado por Git y cada clon debe configurar el suyo.
