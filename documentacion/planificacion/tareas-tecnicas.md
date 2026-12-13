# Tareas técnicas y base existente

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad             |
| -------- | --------- | ----------------------- |
| TT01.1   | Alejandra | Baja · 2                |
| TT01.2   | Alejandra | Media · 3               |
| TT01.3   | Alejandra | Media · 3               |
| TT01.4   | Alejandra | Media · 3               |
| TT02.1   | Sandra    | Baja · 2                |
| TT02.2   | Sandra    | Baja · 2                |
| TT02.3   | Fabiana   | Media · 3               |
| TT02.4   | Diego     | Media · 3               |
| TT02.5   | Fabiana   | Baja · 2                |
| TT03.1   | Tania     | Media · 3               |
| TT03.2   | Fabiana   | Alta · 5                |
| TT03.3   | Alejandra | Media · 3               |
| TT03.4   | Alejandra | Baja · 2                |
| TT04.1   | Sandra    | Media · 3               |
| TT04.2   | Joaquín   | Media · 3               |
| TT04.3   | Joselin   | Alta · 5                |
| TT04.4   | Fabiana   | Media · 3               |
| TT04.5   | Joaquín   | Media · 3               |
| TT05.1   | Diego     | Baja · 2                |
| TT05.2   | Fabiana   | Media · 3               |
| TT05.3   | Joaquín   | Media · 3               |
| TT05.4   | Sandra    | Baja · 2                |
| TT06.1   | Alejandra | Media · 3               |
| TT06.2   | Alejandra | Alta · 5                |
| TT06.3   | Diego     | Media · 3               |
| TT06.4   | Diego     | Baja · 2                |
| TT06.5   | Alejandra | Media · 3 · condicional |

## Base existente y trabajo pendiente

La revisión local encontró código de arranque, dos lockfiles y el esquema y los tipos generados. Antes de la publicación inicial, el repositorio remoto y el Project estaban vacíos. Esto distingue archivos existentes de resultados ya publicados o demostrados.

| Elemento             | Qué existe                                           | Qué falta acreditar                                                                   |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Django y React       | Estructura, consulta de estado y pantallas iniciales | Arranque y conexión real, con resultado registrado                                    |
| Dependencias         | `backend/uv.lock` y `frontend/package-lock.json`     | Revisión y versionado de la resolución; instalación reproducible                      |
| OpenAPI              | Esquema de estado y tipos de openapi-typescript      | Revisar diferencias, versionarlos y comprobar regeneración sin cambios                |
| Calidad              | Ruff, ESLint, Prettier, hooks y primeras pruebas     | Registrar la suite pertinente con dependencias y PostgreSQL disponibles               |
| CI                   | Workflow de GitHub Actions preparado                 | Publicación y ejecución remota satisfactoria; ampliar comprobaciones por entrega      |
| Contenedores         | Dockerfiles, Nginx y Compose de tres servicios       | Construcción, arranque y comprobación del conjunto                                    |
| Arquitectura y datos | Documento completo, diccionario lógico y catálogos   | Alinear el diccionario físico y convertir el subconjunto de prueba en datos cargables |

El trabajo existente se reconoce como base técnica. No se vuelve a repartir como si estuviera por escribir ni se atribuye a quien no lo realizó. Que exista un workflow no equivale a que CI ya haya pasado.

## TT01 · Consolidar y verificar la base existente

**Resultado:** un arranque repetible con dependencias, contrato, herramientas y CI comprobados.

- [ ] TT01.1 Revisar y versionar los lockfiles y los archivos realmente generados; retirar las indicaciones de instantánea inicial que ya hayan quedado superadas.
- [ ] TT01.2 Verificar instalación, hooks, formato, lint, tipos, pruebas con PostgreSQL y build; comprobar además `make contrato-check` tras registrar el contrato inicial. Concretar los fallos sustanciales como tareas del componente afectado, con encargado y estimación propios.
- [ ] TT01.3 Construir y arrancar backend, frontend y PostgreSQL con Compose; aplicar migraciones y demostrar el estado desde la web.
- [ ] TT01.4 Revisar el remoto, publicar la base acordada y comprobar una ejecución real de Actions, incluida la detección de diferencias del contrato generado.

**Cierre:** evidencia de comandos y CI, arranque reproducible y PR revisado. La configuración inicial ya existente se conserva; se corrige o amplía según los resultados. La autoría del arranque no se distribuye artificialmente entre integrantes.

## TT02 · Concretar acuerdos de integración

**Resultado:** contratos y responsables externos identificados, con ejemplos aceptados por los consumidores.

**Avance del 13/11/2026:** la [guía mínima de integración](../integracion/minimo-funcional.md) define la estructura y el emisor de sesión de 01C, la validación de acceso, ADM/USR, PEN y los centros iniciales ADM/VEN/LOG. Las definiciones están preparadas; siguen pendientes las confirmaciones de II/III sobre acceso y centros y el mapeo físico del integrador. TT02.1 y TT02.2 permanecen abiertas por esos acuerdos externos. Tania publica la implementación en OpenAPI; la existencia de la guía no acredita endpoints disponibles.

- [ ] TT02.1 Acordar identificador de empresa, emisor y validación de identidad, acceso a empresas y mapeo de permisos de aplicación.
- [ ] TT02.2 Confirmar propietario de centros, códigos compartidos y consulta de moneda PEN con III.
- [ ] TT02.3 Acordar con II consulta de cuentas/dimensiones, uso histórico y política de cambios concurrentes; concretar UUID frente a código de hasta 24 dígitos en cada referencia.
- [ ] TT02.4 Acordar ejecución neta mensual, periodos, extornos y errores; distinguir ejercicio presupuestal de apertura/cierre de periodos contables y definir la consulta de ejercicios solicitada por II. Confirmar con II y III el identificador de origen y los reintentos sin duplicados.
- [ ] TT02.5 Registrar rutas, autenticación, ejemplos, topología de integración y estado de cada acuerdo, distinguiendo una respuesta simulada de un contrato validado.

**Cierre:** cada acuerdo tiene evidencia de confirmación y consumidor identificado. Se cierran los puntos por separado conforme sean necesarios. II implementa sus asientos e idempotencia y III sus operaciones y monedas; 01C implementa sus maestros y sus adaptadores.

## TT03 · Alinear diccionario físico y datos de demostración

**Resultado:** un modelo esencial coherente con las reglas y datos iniciales cargables de forma repetible.

- [ ] TT03.1 Reconciliar el Excel con UUID, claves de negocio, nomenclatura, catálogos maestros requeridos —incluida Tabla 17— y esquema o prefijos PostgreSQL; revisar normalización según las dependencias reales.
- [ ] TT03.2 Definir cuentas, planes, centros, habilitaciones, presupuesto, techo y asignaciones; especificar restricciones, índices y mecanismo mínimo de auditoría en el diccionario.
- [ ] TT03.3 Implementar un comando de carga controlada y repetible del subconjunto PCGE con sus ancestros y un conjunto de prueba autorizado: plan, ADM/VEN/LOG, 6211001, 6352001, 6361001 y 1041001; comprobar su ejecución con los modelos disponibles.
- [ ] TT03.4 Verificar que repetir la preparación no duplique registros ni modifique datos ajenos a la demostración; documentar referencia de empresa y moneda externas.

La [conciliación del diccionario](../datos/README.md#conciliación-del-diccionario-tt031) documenta las equivalencias y las decisiones físicas que requieren revisión en TT03.2.

**Cierre:** diccionario revisado y datos consistentes. Las migraciones se implementan con las historias que utilizan cada entidad; no se mantiene un DDL paralelo. La justificación de formas normales corresponde al modelo esencial; auxiliares y su relación independiente siguen como ampliación.

## TT04 · Verificar calidad transversal por entregable

La [matriz de aceptación](../matriz-aceptacion.md) reúne los casos por historia y los resultados por hito de TT04.1. Los casos preparados y las pruebas aisladas no acreditan aceptación integrada.

**Resultado:** evidencia de que las funciones preservan seguridad, integridad y compatibilidad.

- [ ] TT04.1 Mantener una matriz de aceptación por historia y ejecutar pruebas funcionales en cada hito, incluyendo mensajes, carga, vacío, errores, etiquetas de formularios y navegación con teclado.
- [ ] TT04.2 Verificar roles, acceso cruzado entre empresas/planes, credenciales ausentes o vencidas, limpieza de contexto y ausencia de credenciales en localStorage y logs; comprobar respuestas sin detalles internos.
- [ ] TT04.3 Probar concurrencia de códigos, jerarquías, asignaciones y aprobaciones sobre PostgreSQL real, con transacciones y restricciones pertinentes.
- [ ] TT04.4 Comprobar contratos, nulos, paginación, decimales, timeouts y servicios externos indisponibles; validar el formato común de errores de negocio y los códigos 400/401/403/404/409/503 acordados, conservando el contrato propio del endpoint de estado. Confirmar que los simuladores no acrediten integración final.
- [ ] TT04.5 Medir consultas del listado para detectar lecturas repetidas por fila, revisar auditoría y comprobar que cada defecto corregido tenga una verificación de regresión pertinente.

### TT04.3 · Escenarios concurrentes

La verificación usa PostgreSQL real, transacciones independientes y comprueba los invariantes persistidos. Los escenarios de concurrencia de centros (códigos duplicados y jerarquías cíclicas cruzadas) están en las pruebas de API de centros. Esta entrega añade carreras de alta cuenta–centro duplicada y de aprobación de dos presupuestos del mismo plan y año.

| Operación concurrente                                           | Invariante a comprobar                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Dos altas con el mismo código de cuenta y plan                  | Solo una alta se confirma; la otra recibe conflicto y no duplica el código.    |
| Dos cambios que juntos crearían un ciclo jerárquico             | La jerarquía final sigue acíclica; al menos una operación se rechaza.          |
| Dos asignaciones que compiten por el saldo restante de un techo | La suma confirmada no supera el techo anual; una operación incompatible falla. |
| Dos aprobaciones del mismo ámbito empresa/plan/año              | Como máximo una termina en APR.                                                |

Para cada caso, preparar datos aislados, ejecutar ambas operaciones solapadas, esperar su finalización y comprobar tanto respuestas como invariantes persistidos. No usar SQLite como sustituto de la prueba PostgreSQL.

**Cierre:** resultados vinculados a las historias y defectos resueltos o explícitamente pendientes. Las pruebas de cada historia se implementan con ella; esta tarea reúne las comprobaciones entre componentes y los resultados por hito.

## TT05 · Demostrar la integración real entre I, II y III

**Resultado:** recorrido funcional entre los tres módulos. El orden de la operación de prueba es III → II → I.

- [ ] TT05.1 Coordinar y ejecutar el escenario con empresa/plan compartidos, PEN activo, centro ADM y presupuesto anual APR de S/12 000, distribuido en S/1 000 mensuales a 6361001.
- [ ] TT05.2 Registrar en III una salida de S/100 y verificar que II consulte cuentas/centro en I y contabilice debe 6361001 y haber 1041001 con periodo abierto.
- [ ] TT05.3 Reenviar la misma operación conforme al contrato y comprobar con II y III que exista un solo asiento.
- [ ] TT05.4 Consultar ejecución desde I, demostrar la diferencia de S/900 y conservar identificadores, respuestas y pruebas del recorrido, incluidos errores acordados.

**Dependencias:** HU04, HU06, HU09, HU10 y los contratos y servicios reales correspondientes de TT02.

**Cierre:** demostración con los servicios de los tres equipos. Los importes son un caso de integración y partida doble; no representan una liquidación tributaria de una factura real.

## TT06 · Preparar entrega final y operación reproducible

**Resultado:** otra persona puede instalar, ejecutar, revisar y recuperar el proyecto siguiendo su documentación.

- [ ] TT06.1 Verificar desde una copia limpia instalación con locks, variables de entorno, migraciones, datos de prueba, arranque en Compose y acceso web.
- [ ] TT06.2 Implementar y documentar un comando o script reproducible para copiar PostgreSQL y restaurarlo en una base aislada; ejecutarlo y comprobar los datos recuperados.
- [ ] TT06.3 Actualizar README, diccionario, arquitectura, contratos, instrucciones de contribución y avances; enlazar PR, verificaciones y demostración por entregable.
- [ ] TT06.4 Comprobar acceso de los equipos autorizados al repositorio y Project, secretos ignorados, revisión de PR y permisos de integración; registrar defectos conocidos.
- [ ] TT06.5 Si se acuerda un servidor público, concretar dominio, HTTPS, hosts, orígenes CSRF, secretos y exposición de puertos; comprobar ese entorno antes de anunciarlo como desplegado.

**Dependencias:** entregables esenciales, TT04 y TT05. La preparación de documentación y recuperación puede comenzar antes. El servidor público es una condición adicional sujeta al entorno de entrega acordado, no un proveedor cloud impuesto por este backlog.


La prueba concurrente de aprobacion de #104 comprueba solo la restriccion unica de PostgreSQL mediante actualizaciones directas. No prueba permisos, reglas, auditoria ni el servicio BOR→APR, que sigue pendiente en HU09. Las pruebas de habilitacion y de alta de cuentas si utilizan los servicios y cuentas persistidas.
