# Formulación y aprobación del presupuesto

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU07.1   | Sandra    | Alta · 5    |
| HU07.2   | Max       | Alta · 5    |
| HU07.3   | Alejandra | Media · 3   |
| HU08.1   | Sandra     | Alta · 5    |
| HU08.2   | Joselin   | Alta · 5    |
| HU08.3   | Max       | Alta · 5    |
| HU08.4   | Joaquín   | Alta · 5    |
| HU09.1   | Joselin   | Alta · 5    |
| HU09.2   | Sandra    | Alta · 5    |
| HU09.3   | Joaquín   | Media · 3   |
| HU09.4   | Joaquín   | Alta · 5    |

## HU07 · Crear y consultar un presupuesto borrador

**Historia:** como usuario autorizado de la empresa, quiero abrir un presupuesto anual en PEN para preparar la distribución de gastos del plan.

**Dependencias:** HU01, diccionario presupuestal de TT03 y consulta de PEN acordada con III en TT02.

**Subtareas:**

- [ ] HU07.1 Implementar cabecera, migración, código/versión y estado BOR, con referencia a plan, año calendario y moneda PEN activa.
- [ ] HU07.2 Construir formulario, listado y detalle del presupuesto, mostrando contexto, versión y estado.
- [ ] HU07.3 Verificar claves únicas, pertenencia al plan, permisos y manejo del fallo de la consulta de moneda; registrar auditoría.

**Aceptación:** el borrador queda en BOR y puede recuperarse dentro del ámbito autorizado. Sus meses pertenecen al año elegido y su moneda es PEN. La demostración utiliza la moneda del catálogo real de III; las simulaciones se identifican durante el desarrollo.

## HU08 · Distribuir techos y asignaciones mensuales

**Historia:** como usuario autorizado de la empresa, quiero asignar gastos por centro, cuenta y mes para distribuir el presupuesto sin superar los techos disponibles.

**Dependencias:** HU06 y HU07.

**Subtareas:**

- [x] HU08.1 Implementar techo anual por centro y asignaciones mensuales con NUMERIC(18,2), unicidad por techo/cuenta/mes y servicios transaccionales.
- [ ] HU08.2 Validar cuenta imputable, centro habilitado, meses 1–12, importes no negativos y bases esenciales 6211, 6352 y 6361 con sus detalles empresariales.
- [ ] HU08.3 Construir edición mensual y totales calculados por el backend; manejar decimales del contrato sin utilizar cálculos financieros críticos con `number`.
- [ ] HU08.4 Probar sumas exactas, límite del techo, dos ediciones simultáneas, asociaciones ajenas y protección frente a edición fuera de BOR.

### HU08.2 · Reglas de validación de asignaciones

La validación de una asignación usa la vigencia e imputabilidad de la cuenta y comprueba el centro habilitado para el presupuesto. También limita el mes a un entero entre 1 y 12, el importe a un decimal exacto no negativo `NUMERIC(18,2)` y exige detalle empresarial para las bases de gasto 6211, 6352 y 6361.

| Dato o condición       | Aceptar cuando…                                                          | Rechazar cuando…                                                              |
| ---------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Cuenta                 | Pertenece al plan del presupuesto, está vigente y es imputable.          | Es agrupadora, no imputable, ajena al plan o inválida para el periodo.        |
| Centro                 | Pertenece a la empresa, está activo y está habilitado para esa cuenta.   | No existe, pertenece a otra empresa, está inactivo o no está habilitado.      |
| Mes                    | Es un entero entre 1 y 12 del año del presupuesto.                       | Está fuera del rango, no es entero o pertenece a otro ejercicio.              |
| Importe                | Es decimal exacto de dos posiciones y no es negativo.                    | Es negativo, excede la precisión NUMERIC(18,2) o se redondea silenciosamente. |
| Bases esenciales       | La cuenta tiene el detalle empresarial requerido para 6211, 6352 o 6361. | Se intenta imputar directamente a una base que requiere detalle.              |
| Estado del presupuesto | Está en BOR y la escritura respeta el techo anual por centro.            | Está aprobado/anulado o la asignación supera el techo disponible.             |

Los casos ejecutables deben cubrir valores frontera (meses 1 y 12, importe cero, límite del techo), cuenta/centro ajenos y detalle empresarial ausente. Las restricciones de techo y estado complementan HU08.1/HU08.4.

La función `validar_asignacion_mensual` implementa estas reglas de entrada y las pruebas PostgreSQL verifican meses inválidos, importes negativos o fuera de precisión, bases fuera del alcance y falta de detalle empresarial, además de una asignación válida.

**Aceptación:** la suma de asignaciones de un centro no supera su techo anual; las restricciones se mantienen también bajo concurrencia. El detalle empresarial está parametrizado antes de imputar y todas las escrituras respetan un orden de bloqueo consistente.

## HU09 · Aprobar y anular el presupuesto

**Historia:** como usuario autorizado de la empresa, quiero aprobar un presupuesto válido o anularlo con motivo para controlar su uso y conservar el historial.

**Dependencias:** HU08.

**Subtareas:**

- [x] HU09.1 Implementar BOR → APR y anulación a ANU con motivo; validar al menos un techo y una asignación válidos y como máximo un APR por empresa/plan/año.
- [ ] HU09.2 Implementar confirmaciones y representación del estado; proteger todas las rutas de escritura de un aprobado o anulado.
- [x] HU09.3 Permitir crear un nuevo BOR tras anular el aprobado, conservando su versión anterior y sin copia automática.
- [ ] HU09.4 Probar aprobaciones simultáneas, intentos de edición por API, permisos y trazabilidad de las transiciones.

### HU09.1 · Transiciones y rechazos implementados

Los endpoints de aprobación y anulación aplican las reglas de dominio sobre las entidades persistidas. Ambos requieren sesión, CSRF y acceso a la empresa; las escrituras bloquean primero el plan y luego el presupuesto, en el mismo orden que techos y asignaciones. La aprobación revalida centros, cuentas, vigencia, importes y límites en la transacción; el índice único de PostgreSQL y el bloqueo del plan impiden dos aprobados concurrentes para el mismo plan y año. La anulación solo acepta APR y guarda el motivo junto con actor, instante y transición en auditoría. Los roles generales ADM y USR usan las funciones contables de las empresas a las que están asignados.

| Transición o intento                | Condiciones                                                                                                                                      | Resultado esperado                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| BOR → APR                           | Usuario ADM o USR activo y asignado a la empresa; al menos un techo y una asignación válidos; ningún otro APR para la misma empresa, plan y año. | Aprobar una sola vez y conservar actor, fecha y versión.                              |
| BOR → APR sin contenido válido      | Falta un techo o asignación válida.                                                                                                              | Rechazar; conservar el presupuesto en BOR.                                            |
| BOR → APR cuando ya existe otro APR | Otra aprobación para empresa/plan/año ya está vigente, incluso bajo concurrencia.                                                                | Rechazar con conflicto; no dejar dos presupuestos APR.                                |
| APR → ANU                           | Se proporciona motivo y el usuario ADM o USR está activo y asignado a la empresa.                                                                | Anular conservando la versión aprobada y el motivo.                                   |
| APR o ANU → edición de importes     | Se intenta modificar el contenido de un estado protegido.                                                                                        | Rechazar la escritura y conservar el historial.                                       |
| ANU → nuevo BOR                     | Se crea otra versión para corregir el presupuesto anulado.                                                                                       | Crear un BOR nuevo sin copiar asignaciones automáticamente; conservar la versión ANU. |

La API expone `POST .../presupuestos/{id_presupuesto}/aprobar/` sin campos editables y `POST .../presupuestos/{id_presupuesto}/anular/` con motivo obligatorio. Un BOR vacío se conserva en BOR cuando no cumple las condiciones de aprobación; solo APR puede pasar a ANU.

**Aceptación:** un aprobado queda protegido; un usuario sin acceso activo a la empresa no aprueba ni anula; dos aprobaciones concurrentes no producen dos presupuestos APR para el mismo ámbito. La corrección conserva el presupuesto anterior y su motivo de anulación.

### HU09.3 · Nueva versión tras anulación

La API permite crear la versión siguiente en BOR después de anular el aprobado. La prueba de recorrido cubre asignación, aprobación, anulación con motivo y creación del nuevo BOR; verifica que auditoría conserva el motivo, que la versión ANU retiene sus asignaciones y que la versión nueva no copia techos ni asignaciones. `make pruebas` pasó: 142 pruebas de backend y 72 de frontend.


## Entrega de HU08.1

Sandra asume e implementa #40: techo anual y asignaciones mensuales persistidos, operaciones de creacion/edicion, totales exactos, reemplazo idempotente y control transaccional del limite. Reutiliza las reglas de Sharon de HU08.2 y las conecta al contexto real. Las rutas, auditoria y errores se documentan en [datos](../datos/README.md#techos-y-asignaciones-mensuales-hu081). La interfaz (#42), verificacion independiente (#43), aprobacion/anulacion (#44) y adopcion externa conservan sus alcances; no se cierra HU08 completa.
