# Formulación y aprobación del presupuesto

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU07.1   | Sandra    | Alta · 5    |
| HU07.2   | Max       | Alta · 5    |
| HU07.3   | Alejandra | Media · 3   |
| HU08.1   | Tania     | Alta · 5    |
| HU08.2   | Joselin   | Alta · 5    |
| HU08.3   | Max       | Alta · 5    |
| HU08.4   | Joaquín   | Alta · 5    |
| HU09.1   | Joselin   | Alta · 5    |
| HU09.2   | Sandra    | Alta · 5    |
| HU09.3   | Joaquín   | Media · 3   |
| HU09.4   | Joaquín   | Alta · 5    |

## HU07 · Crear y consultar un presupuesto borrador

**Historia:** como Responsable contable, quiero abrir un presupuesto anual en PEN para preparar la distribución de gastos del plan.

**Dependencias:** HU01, diccionario presupuestal de TT03 y consulta de PEN acordada con III en TT02.

**Subtareas:**

- [ ] HU07.1 Implementar cabecera, migración, código/versión y estado BOR, con referencia a plan, año calendario y moneda PEN activa.
- [ ] HU07.2 Construir formulario, listado y detalle del presupuesto, mostrando contexto, versión y estado.
- [ ] HU07.3 Verificar claves únicas, pertenencia al plan, permisos y manejo del fallo de la consulta de moneda; registrar auditoría.

**Aceptación:** el borrador queda en BOR y puede recuperarse dentro del ámbito autorizado. Sus meses pertenecen al año elegido y su moneda es PEN. La demostración utiliza la moneda del catálogo real de III; las simulaciones se identifican durante el desarrollo.

## HU08 · Distribuir techos y asignaciones mensuales

**Historia:** como Responsable contable, quiero asignar gastos por centro, cuenta y mes para distribuir el presupuesto sin superar los techos disponibles.

**Dependencias:** HU06 y HU07.

**Subtareas:**

- [ ] HU08.1 Implementar techo anual por centro y asignaciones mensuales con NUMERIC(18,2), unicidad por techo/cuenta/mes y servicios transaccionales.
- [ ] HU08.2 Validar cuenta imputable, centro habilitado, meses 1–12, importes no negativos y bases esenciales 6211, 6352 y 6361 con sus detalles empresariales.
- [ ] HU08.3 Construir edición mensual y totales calculados por el backend; manejar decimales del contrato sin utilizar cálculos financieros críticos con `number`.
- [ ] HU08.4 Probar sumas exactas, límite del techo, dos ediciones simultáneas, asociaciones ajenas y protección frente a edición fuera de BOR.

**Aceptación:** la suma de asignaciones de un centro no supera su techo anual; las restricciones se mantienen también bajo concurrencia. El detalle empresarial está parametrizado antes de imputar y todas las escrituras respetan un orden de bloqueo consistente.

## HU09 · Aprobar y anular el presupuesto

**Historia:** como Responsable contable, quiero aprobar un presupuesto válido o anularlo con motivo para controlar su uso y conservar el historial.

**Dependencias:** HU08.

**Subtareas:**

- [ ] HU09.1 Implementar BOR → APR y anulación a ANU con motivo; validar al menos un techo y una asignación válidos y como máximo un APR por empresa/plan/año.
- [ ] HU09.2 Implementar confirmaciones y representación del estado; proteger todas las rutas de escritura de un aprobado o anulado.
- [ ] HU09.3 Permitir crear un nuevo BOR tras anular el aprobado, conservando su versión anterior y sin copia automática.
- [ ] HU09.4 Probar aprobaciones simultáneas, intentos de edición por API, permisos y trazabilidad de las transiciones.

**Aceptación:** un aprobado queda protegido; Consulta no aprueba ni anula; dos aprobaciones concurrentes no producen dos presupuestos APR para el mismo ámbito. La corrección conserva el presupuesto anterior y su motivo de anulación.
