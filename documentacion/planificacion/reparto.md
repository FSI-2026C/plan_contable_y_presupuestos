# Propuesta de reparto del proyecto

[Volver al índice de planificación](../planificacion.md)

**Estado: publicado en [GitHub Projects](https://github.com/orgs/FSI-2026C/projects/2).** Cada una de las 61 subtareas tiene un encargado propuesto en su documento. Se utilizan los nombres abreviados del [equipo](../../README.md#equipo). La propuesta conserva las 16 tarjetas principales y no atribuye a los integrantes trabajo inicial que no hayan realizado.

## Criterios de evaluación

Se ha considerado el alcance escrito de cada subtarea, afinidad con el rol, dependencias, riesgo de integración y posibilidad de aportar código verificable. Se asume disponibilidad semejante porque todavía no se conocen las horas ni la experiencia individual. Las estimaciones se ajustarán con esa información.

| Complejidad | Puntos relativos | Interpretación                                                              |
| ----------- | ---------------- | --------------------------------------------------------------------------- |
| Baja        | 2                | Verificación acotada, acuerdo o ajuste conocido                             |
| Media       | 3                | Un componente o automatización con integración y pruebas                    |
| Alta        | 5                | Reglas transaccionales, permisos, varios componentes o integración incierta |

Los puntos expresan esfuerzo relativo previsto: no son horas, avance realizado ni una calificación individual. Una espera externa se registra como bloqueo. Dos tareas de 5 puntos pueden tener riesgos diferentes; si resultan demasiado amplias, se desglosan antes de programar.

## Carga y aportes propuestos

| Integrante y rol             | Subtareas   | Puntos       | Aporte de código previsto                                                                  |
| ---------------------------- | ----------- | ------------ | ------------------------------------------------------------------------------------------ |
| Diego · Scrum Master         | 6           | 16           | Verificación de centros, coordinación y demostración integrada                             |
| Sandra · Product Owner       | 8           | 29           | Consultas de cuentas, cabecera de presupuesto, protección de estados y comparación mensual |
| Tania · Backend              | 6           | 28           | Backend del portal común, cuentas, jerarquías y asignaciones transaccionales       |
| Max · Frontend               | 8           | 36           | Frontend del portal común, centros, formularios, listados y distribución mensual           |
| Joaquín · QA / Pruebas       | 8           | 28           | Pruebas automatizadas, seguridad/concurrencia y nuevo borrador tras anulación              |
| Fabiana · Arquitectura       | 7           | 23           | Modelo físico, contratos, validación de integración y adaptador a II                       |
| Alejandra · DevOps           | 9 + 1 cond. | 27 + 3 cond. | Carga de datos, comprobación de moneda y automatización de arranque/recuperación           |
| Joselin · Patrones de diseño | 8           | 34           | Centros, auditoría, baja lógica, habilitaciones y reglas de aprobación                              |

Son **60 subtareas esenciales, con 221 puntos iniciales**, y una adicional condicional de despliegue público: TT06.5, de 3 puntos. Tras las reasignaciones del 13/11/2026 y 24/11/2026, la carga esencial registrada queda entre 16 y 36 puntos por persona. Los puntos de HU01.1 y HU01.2 todavía requieren reestimación porque ahora incluyen la administración del portal común. La suma anterior no mide ese alcance nuevo ni acredita implementación.

El detalle de encargados está en [cuentas](cuentas.md), [centros](centros-de-costo.md), [presupuestos](presupuestos.md), [ejecución](ejecucion.md) y [tareas técnicas](tareas-tecnicas.md).

## Cómo se reparte la responsabilidad

- El encargado implementa y demuestra todo el alcance de su subtarea. En tareas mixtas, también le corresponde la parte API/frontend descrita; no queda trabajo servidor implícitamente encargado a Tania. Utiliza los servicios ya definidos por otras subtareas.
- Los roles orientan el trabajo y conservan su función transversal. Diego y Sandra tienen funcionalidades propias; Joaquín también implementa el nuevo BOR tras anulación. Los patrones se aplican donde resuelven reglas concretas, sin añadir capas artificiales.
- Alejandra conserva el CI y los contenedores existentes. Su trabajo nuevo incluye carga repetible y copia/restauración automatizada; las comprobaciones ya satisfechas se reconocen sin rehacerlas.
- Las correcciones sustanciales que aparezcan al verificar la base se registran con su alcance y encargado; TT01.2 no absorbe indefinidamente problemas de todo el proyecto.

## Dependencias y orden de arranque

La carga total no equivale a una carga semanal idéntica. Max concentra pantallas; Tania, reglas y persistencia; Fabiana necesita contratos externos. El [orden de trabajo](orden-de-trabajo.md) determina qué puede iniciarse.

Para preparar el primer entregable se priorizan:

1. **Alejandra:** TT01.1–TT01.4 para cerrar la verificación de la base existente.
2. **Sandra:** TT02.1–TT02.2 para concretar identidad, empresas y maestros externos.
3. **Tania y Fabiana:** TT03.1 y TT03.2, respectivamente, para alinear diccionario e identificación antes de generar modelos.
4. **Tania y Max:** HU01.1 y HU01.2 a partir de la estructura común de empresas/usuarios y del contrato de sesión acordado; **Joaquín** prepara HU01.3 a partir de ese contrato. El frontend puede preparar pantallas mientras se concreta la API; su aceptación requiere integración real.
5. **Tania, Max y Joselin:** HU02.1, HU02.2 y HU02.4, respectivamente, con sus dependencias listas. Las pruebas de HU02.3 corresponden a **Joaquín**.

Los componentes visuales y pruebas pueden prepararse contra contratos definidos; su aceptación requiere el recorrido real. Las migraciones paralelas de cuentas, centros y presupuestos se coordinan antes de integrarlas para conservar un historial coherente.

## Ajustes surgidos de la revisión

Tres revisiones separadas contrastaron alcance, reparto y base existente. Confirmaron la cobertura esencial y concretaron tareas de errores comunes, ciclo de autenticación, campos reservados, baja sin borrado físico, límites de bloqueo durante HTTP y comprobación del contrato local.

Se intercambiaron TT03.2 y HU05.1: Fabiana define el modelo físico y Tania implementa la persistencia o adaptador de centros. Esto conserva sus cargas y evita concentrar el diseño físico previo y su implementación en Backend. Las pruebas específicas permanecen repartidas entre quienes implementan y QA.

En el reparto inicial se publicaron 43 subtareas vinculadas a cuentas de GitHub y 18 con el encargado por nombre y la etiqueta cuenta-pendiente. Al asignar HU01.2 y HU05.2 a Max, estas dos tarjetas dejan de tener cuenta pendiente. Las fechas siguen pendientes del calendario del curso; asignar una tarjeta no acredita su ejecución.

## Reasignación del 13/11/2026

Sandra encarga a Backend y Frontend el portal integrador y el mantenimiento de centros. Se ajustan las tarjetas existentes y se conservan sus relaciones de dependencia; no se crean subtareas duplicadas.

| Subtarea | Responsable actual | Cambio de alcance o asignación                                                                                                                               |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| HU01.1   | Tania (`tniia`)    | Recibe de Fabiana el backend de acceso y lo amplía con empresas, usuarios, roles ADM/USR y asignaciones. Conserva el plan y los errores comunes de la tarea. |
| HU01.2   | Max (`mramirezcc`) | Recibe de Diego el frontend de acceso y lo amplía con login, administración, selector de empresa y navegación hacia I, II y III.                             |
| HU05.1   | Tania (`tniia`)    | Conserva la persistencia de centros y concreta la API de mantenimiento en 01C para la empresa autorizada.                                                    |
| HU05.2   | Max (`mramirezcc`) | Recibe de Diego la interfaz de centros y la enlaza desde el portal.                                                                                          |

Diego conserva HU05.3; Joaquín conserva HU01.3 y sus comprobaciones de acceso. Fabiana conserva sus otras tareas de arquitectura y contratos. La estimación del reparto debe revisarse por la mayor carga de Tania y Max; no se redistribuyen otras tareas sin un nuevo acuerdo.

Tania coordina los contratos del portal y centros con Max, Fabiana y los consumidores de II/III y publica la versión implementada en OpenAPI. Max puede preparar su trabajo, pero conserva los PR en Draft hasta disponer del contrato y del backend, integrar y verificar el recorrido. Ambos abren sus PR hacia `develop`; los incrementos validados pasan de `develop` a `main`.

## Reasignación del 24/11/2026

Sandra reasigna HU05.1 (#31) de Tania a Joselin Sharon (`SharonCondoriUNSA`), que recibe la persistencia, lógica de negocio, API y pruebas del mantenimiento de centros de costo. La tarea permanece en Ready; no se crea una subtarea duplicada ni se atribuye trabajo todavía no ejecutado.

Sharon puede aplicar una separación sencilla entre persistencia y servicios de validación para reutilizar pertenencia a empresa, unicidad, jerarquía y baja lógica. No se exigen interfaces, repositorios genéricos ni jerarquías de clases si no aportan al caso.

Tania conserva HU01.1, TT03.1 y la coordinación/revisión del contrato de centros con Max, Fabiana y II/III. Sharon implementa serializers/vistas y genera OpenAPI y tipos con el flujo existente; coordina con Tania antes de cambiar el contrato. Max conserva HU05.2 y Diego HU05.3.

La carga de referencia cambia de Tania 7 tareas/33 puntos a 6/28, y de Joselin 7/29 a 8/34. El total esencial permanece en 60 tareas/221 puntos; no se reestima el alcance ampliado del portal en este ajuste.
