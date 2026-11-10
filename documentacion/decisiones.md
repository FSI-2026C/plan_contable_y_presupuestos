# Decisiones técnicas

| Decisión                                                    | Motivo y límite                                                                                                                                    |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo con `backend/` y `frontend/`                       | Permite revisar API y consumo juntos sin herramientas adicionales de orquestación. Conserva la estructura estándar de los frameworks.              |
| DRF → OpenAPI → tipos TypeScript                            | Reduce definiciones duplicadas. Los tipos no validan por sí solos respuestas externas en ejecución.                                                |
| PostgreSQL en desarrollo y pruebas                          | Evita ocultar diferencias de integridad y concurrencia usando otra base para las pruebas.                                                          |
| uv y npm con locks                                          | Gestionan dependencias por componente. Los locks ya existen localmente; falta revisar y versionar la resolución y demostrar su reproducción.       |
| Ruff, ESLint, Prettier y un flujo prek                      | Automatizan reglas concretas de formato y legibilidad, sin instalar Husky ni runners duplicados.                                                   |
| Nginx + Gunicorn + PostgreSQL                               | Tres servicios con funciones separadas. Compose permite ejecutarlos juntos; el despliegue público aún necesita HTTPS y configuración del servidor. |
| Migraciones fuera del arranque de Gunicorn                  | Evita aplicar migraciones concurrentemente si se amplía la cantidad de procesos o réplicas.                                                        |
| Autenticación por sesión provisional y permisos por defecto | Mantiene cerradas las futuras vistas, excepto estado. No resuelve identidad común, JWT ni acceso por empresa.                                      |
| Base inicial sin modelos contables                          | Primero se debe alinear el diccionario físico y los contratos compartidos antes de implementar el CRUD.                                            |

Las decisiones funcionales del módulo completo, incluida la identificación UUID y el código contable textual de hasta 24 caracteres, se desarrollan en la arquitectura. La base actual no implementa esas entidades todavía.
