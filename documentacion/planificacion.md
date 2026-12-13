# Planificación del proyecto completo

Esta planificación cubre el alcance esencial del grupo 01C: cuentas, centros, presupuestos e integración con II y III. Se organiza en documentos por tema para consultar cada parte según el trabajo que se vaya a realizar.

Los identificadores HU y TT son referencias de esta documentación, no números de issues ya creados. El reparto de encargados está publicado en [GitHub Projects](https://github.com/orgs/FSI-2026C/projects/2). Las fechas se ajustarán al calendario del curso.

## Por dónde empezar

La [propuesta de reparto](planificacion/reparto.md) explica la complejidad, carga y aporte previsto de cada integrante. Los documentos de tareas muestran el encargado propuesto de cada subtarea.

Primero revisa el orden de trabajo; después abre las historias o tareas del entregable correspondiente. Los centros y la cabecera del presupuesto pueden avanzar en paralelo a las cuentas cuando sus dependencias estén disponibles.

| Documento                                             | Qué contiene                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Orden de trabajo](planificacion/orden-de-trabajo.md) | Hitos, diagrama y dependencias entre tareas                                          |
| [Cuentas y acceso](planificacion/cuentas.md)          | HU01–HU04: empresa y plan autorizados, creación, consulta, modificación y baja       |
| [Centros de costo](planificacion/centros-de-costo.md) | HU05–HU06: centros válidos y habilitación por cuenta                                 |
| [Presupuestos](planificacion/presupuestos.md)         | HU07–HU09: borrador, distribución, aprobación y anulación                            |
| [Consulta de ejecución](planificacion/ejecucion.md)   | HU10: comparación mensual con la ejecución de II                                     |
| [Tareas técnicas](planificacion/tareas-tecnicas.md)   | Base existente y TT01–TT06: entorno, acuerdos, datos, calidad, integración y entrega |
| [Cobertura del alcance](planificacion/cobertura.md)   | Relación entre requisitos de la arquitectura y tareas; ampliaciones posteriores      |
| [GitHub Projects](planificacion/github-projects.md)   | Estados, subtareas, bloqueos, fechas, Roadmap y seguimiento                          |

## Cómo organizar el trabajo

Se proponen **16 tarjetas principales: 10 historias de usuario y 6 tareas técnicas**. Cada tarjeta contiene subtareas y criterios para comprobar su resultado.

- Una **historia de usuario (HU)** explica qué necesita un usuario y para qué. Se termina cuando el recorrido funciona con sus permisos, interfaz, API y pruebas.
- Una **tarea técnica (TT)** prepara o verifica algo necesario para el producto, como CI, contratos compartidos o recuperación de datos. Tiene un resultado comprobable aunque no añada una pantalla.
- Un **hito** agrupa las tarjetas de un entregable. Una **iteración** es un periodo de trabajo; puede contener parte de un hito. Las fechas del curso determinarán su duración.

En GitHub, cada tarjeta principal puede ser un issue. Sus pasos pueden comenzar como una lista de comprobación; cuando un paso necesite responsable, estado o revisión propios, conviene convertirlo en una sub-issue. La relación padre–subtarea permite seguir su progreso en Projects. [Sub-issues en GitHub](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues).

Los roles del equipo son responsabilidades transversales. Cada integrante podrá tomar una subtarea de implementación, pruebas o automatización y conservar sus commits y PR. La historia completa puede involucrar a varias personas. Los roles de Scrum tampoco equivalen a los permisos de la aplicación: el portal común utiliza los roles generales ADM y USR, definidos en el [complemento de empresas y usuarios](integracion/README.md). Las menciones anteriores a Consulta/Responsable contable se conservan como antecedente funcional; no crean roles adicionales en el portal.

Las subtareas tienen un encargado definido en el reparto aprobado. Cada historia incluye las migraciones que necesite, contrato actualizado, pruebas, documentación y evidencia de su recorrido.

## Cuándo una tarjeta está terminada

- Cumple los criterios de aceptación y las comprobaciones aplicables a su resultado.
- Tiene cambios revisados, pruebas pertinentes y evidencia ejecutada; un archivo preparado no basta para afirmar que el recorrido funciona.
- Incluye migraciones, OpenAPI, tipos y documentación afectados por el cambio.
- Enlaza los PR y reconoce la autoría real. Si intervienen varias personas, sus subtareas y aportes se distinguen.
- Declara las dependencias pendientes. Un simulador no acredita la integración final y un check verde no sustituye la aceptación funcional.
