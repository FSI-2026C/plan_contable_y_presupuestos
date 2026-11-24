# Evidencia individual y trabajo por roles

El seguimiento funcional de TT04.1 está en la [matriz de aceptación](matriz-aceptacion.md): criterios por historia, evidencia disponible, límites de las pruebas y recorridos pendientes.

Todos pueden programar. Los roles indican qué aspecto debe cuidar cada persona y permiten que contribuya también en funcionalidades. Esta matriz ofrece ejemplos; no crea tareas, no asigna archivos ni acredita avances todavía inexistentes.

| Integrante                        | Rol                | Ejemplo de aporte ejecutable                                                             | Evidencia complementaria                                               |
| --------------------------------- | ------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Schreiber Landeo Diego Hans       | Scrum Master       | Mejorar un flujo funcional, corregir una incidencia o automatizar una comprobación       | PR propio, prueba del resultado y seguimiento de bloqueos              |
| Aliaga Chaiña Sandra Gabriela     | Product Owner      | Implementar junto al equipo una validación funcional o casos de aceptación automatizados | Criterios acordados, PR y demostración del caso aceptado               |
| Ayque Puraca, Tania Luz           | Backend            | Implementar una operación del CRUD con validaciones y permisos                           | Pruebas sobre PostgreSQL y consulta real a la API                      |
| Ramirez Ccahuana Max Edu          | Frontend           | Implementar formulario, listado y manejo de errores conectados a la API                  | PR, pruebas de interacción y demostración web                          |
| Quispe Bedregal Joaquín Alejandro | QA / Pruebas       | Automatizar un escenario funcional y reproducir/corregir una regresión                   | Prueba que falla antes del arreglo y pasa después                      |
| Rojas Condori Fabiana Paola       | Arquitectura       | Implementar la integración de un endpoint, su contrato y el consumo tipado desde React   | PR ejecutable, prueba del recorrido y decisión técnica justificada     |
| Choque Sánchez Alejandra Camila   | DevOps             | Implementar o mejorar el arranque en contenedores y una verificación de CI               | Ejecución reproducible, logs de CI y explicación de la configuración   |
| Condori Catunta Joselin Sharon    | Patrones de diseño | Extraer una regla contable a un servicio o implementar un adaptador necesario            | Pruebas del comportamiento y explicación de por qué reduce duplicación |

Arquitectura no necesita limitarse a diagramas. Puede tomar una parte concreta del producto, implementarla de extremo a extremo y comprobar que la separación entre API, servicios y frontend funciona. El patrón elegido debe responder a una necesidad; no se crean clases o capas únicamente para demostrar un patrón.

El trabajo de QA y DevOps incluye código real, aunque sus archivos no sean pantallas o modelos. Si el docente exige además funcionalidad de negocio por integrante, el equipo debe repartir cortes funcionales pequeños entre los ocho y conservar estos roles como responsabilidad transversal. El [reparto por subtarea](planificacion/reparto.md) propone encargados y aportes de código; está aprobado para su publicación.

Para mostrar un avance individual:

1. Identificar el resultado y su criterio de aceptación.
2. Conservar commits propios, con mensajes claros y autoría correcta.
3. Enlazar el PR y mostrar qué partes se implementaron personalmente.
4. Adjuntar una prueba o demostración ejecutada e indicar sus límites.
5. Explicar qué cambió y cómo contribuye al funcionamiento del módulo.

No se atribuirá esta configuración inicial a los ocho integrantes. Tampoco se repartirá su historial artificialmente. El código generado, las descargas y el formato masivo deben distinguirse del código implementado por cada persona.
