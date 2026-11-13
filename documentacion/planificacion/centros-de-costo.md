# Centros de costo y habilitación por cuenta

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU05.1   | Tania     | Alta · 5    |
| HU05.2   | Diego     | Alta · 5    |
| HU05.3   | Diego     | Media · 3   |
| HU06.1   | Joselin   | Media · 3   |
| HU06.2   | Max       | Media · 3   |
| HU06.3   | Joselin   | Media · 3   |

## HU05 · Disponer de centros de costo válidos por empresa

**Historia:** como usuario autorizado, quiero consultar y, cuando corresponda a 01C, mantener los centros para distribuir gastos de la empresa.

**Dependencias:** HU01, diccionario de TT03 y acuerdo de custodia del maestro en TT02.

**Subtareas:**

- [ ] HU05.1 Implementar el contrato y la persistencia o el adaptador de centros según su propietario acordado; preparar ADM, VEN y LOG de demostración.
- [ ] HU05.2 Construir consulta y selección; añadir mantenimiento donde corresponda a 01C, con validación de código único por empresa, estado y vigencia.
- [ ] HU05.3 Verificar permisos, acceso cruzado y conservación de referencias al desactivar un centro; actualizar auditoría y contrato.

**Aceptación:** todos los consumidores usan la misma identificación del centro por empresa. El flujo de administración respeta al propietario del maestro y las referencias históricas se conservan. El acuerdo define quién implementa las escrituras antes de cerrar la tarea.

## HU06 · Habilitar centros para las cuentas

**Historia:** como Responsable contable, quiero definir qué centros se pueden utilizar con una cuenta para que los gastos y presupuestos usen dimensiones válidas.

**Dependencias:** HU03 y HU05.

**Subtareas:**

- [ ] HU06.1 Implementar la relación cuenta–centro y sus restricciones de pertenencia, vigencia y unicidad.
- [ ] HU06.2 Implementar la interfaz de habilitación y el endpoint acordado de consulta de dimensiones para el módulo II, incluida la fecha de operación, utilizando las reglas de HU06.1.
- [ ] HU06.3 Probar asociaciones duplicadas, centros de otra empresa, referencias inactivas y exigencia de centro para gastos presupuestables.

### HU06.3 · Preparación inicial de casos de prueba

Esta matriz prepara los escenarios; no acredita pruebas ejecutadas. Antes de automatizarlos, se necesitan las entidades y reglas implementadas por HU03, HU05 y HU06.1. La validez por fecha debe seguir la vigencia que acuerde el contrato.

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| Asociación duplicada | Crear una habilitación cuenta–centro válida e intentar crearla de nuevo. | Rechazar el duplicado y conservar una sola asociación. |
| Centro de otra empresa | Intentar habilitar para la cuenta un centro perteneciente a otra empresa. | Rechazar la asociación sin guardar una referencia cruzada. |
| Centro inactivo o fuera de vigencia | Intentar una nueva habilitación para una operación cuya fecha cae fuera de la vigencia del centro. | Rechazarla; conservar las referencias históricas ya registradas. |
| Gasto presupuestable sin centro | Crear una asignación para una cuenta de gasto presupuestable sin centro habilitado. | Rechazar la operación. |
| Cuenta que no exige centro | Registrar una cuenta que no exige dimensión sin enviar centro y luego enviar uno inválido. | Permitir omitirlo; validar su pertenencia y vigencia si se proporciona. |
| Presupuesto sin centro | Intentar asignar presupuesto sin centro habilitado. | Rechazar la asignación, pues el presupuesto siempre requiere centro. |

Al convertir los casos en pruebas, usar la fecha de operación del contrato de dimensiones y comprobar también el estado de la base después del rechazo.

**Aceptación:** los gastos presupuestables exigen un centro habilitado; las demás cuentas validan el centro si se envía. El presupuesto siempre exige centro. La contrapartida bancaria de la demostración puede utilizarse sin centro; el auxiliar permanece vacío.
