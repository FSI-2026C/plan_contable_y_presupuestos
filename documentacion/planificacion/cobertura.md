# Cobertura del alcance

[Volver al índice de planificación](../planificacion.md)

La matriz permite revisar el alcance sin depender del número de tarjetas. Los defectos o cambios de acuerdos pueden originar nuevas tareas; no se considera una lista cerrada frente a nueva información.

| Regla o necesidad de la arquitectura                            | Trabajo que la cubre                                        |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| Dependencias, hooks, formato, build, CI y contenedores          | TT01; ampliaciones verificadas en TT04 y TT06               |
| Identidad común, acceso por empresa y dos permisos funcionales  | TT02.1, HU01, TT04.2                                        |
| Plan autorizado y referencia corporativa de empresa             | TT03, HU01                                                  |
| Diccionario físico, normalización y migraciones                 | TT03 y migraciones de cada historia                         |
| UUID, código de hasta 24 dígitos y unicidad                     | TT02.3, HU02, TT04.3                                        |
| PCGE, ancestros, catálogo controlado y datos de prueba          | TT03, HU02                                                  |
| Naturaleza, imputabilidad, jerarquía, ciclos y vigencia         | HU02, HU04                                                  |
| Consulta para frontend y otros módulos; filtros y paginación    | HU03, HU06, TT02.3                                          |
| Código inmutable, baja lógica e historia de movimientos         | HU04, TT02.3                                                |
| Carrera entre modificación de maestros y uso externo            | HU04, TT02.3, TT04.3                                        |
| Centros por empresa, propietario e identificación común         | TT02.2, HU05                                                |
| Habilitación cuenta–centro y exigencia de dimensión             | HU06, HU08                                                  |
| PEN desde III, año calendario y presupuesto BOR                 | TT02.2, HU07                                                |
| Gastos esenciales, techos, meses y decimales exactos            | HU08                                                        |
| Aprobación, anulación, motivo, versión y un solo APR            | HU09                                                        |
| Presupuesto protegido y concurrencia de escrituras              | HU08, HU09, TT04.3                                          |
| Auditoría de actor, instante y acción                           | TT03.2, HU02.4 y escrituras de HU04–HU09, TT04.5            |
| Ejecución neta de II y extornos                                 | TT02.4, HU10                                                |
| Timeouts, errores estructurados y fallo externo sin éxito falso | HU01.1, HU04, HU07, HU10, TT04.4                            |
| OpenAPI y cliente tipado coherentes con la API                  | TT01, todas las historias y TT04.4                          |
| Recorrido real con II y III, sin duplicar el asiento            | TT05                                                        |
| Interfaz usable y verificación de todos los estados             | HU01–HU10, TT04.1                                           |
| Recuperación, configuración y documentación de entrega          | TT06                                                        |
| Evidencia individual, PR y coordinación transversal             | Reglas de finalización de cada tarjeta y guía de evidencias |

Las ampliaciones de la arquitectura quedan identificadas para una fase posterior: auxiliares, ingresos presupuestados, conversión de monedas, comparación de versiones, reformulación asistida, aprobación multinivel, reportes avanzados, importación de cierres por lotes y publicación durable de eventos. El backlog actual desarrolla todo el recorrido esencial acordado.
