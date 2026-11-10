# Consulta de ejecución presupuestal

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU10.1   | Fabiana   | Alta · 5    |
| HU10.2   | Sandra    | Alta · 5    |
| HU10.3   | Diego     | Media · 3   |

## HU10 · Comparar presupuesto y ejecución mensual

**Historia:** como usuario autorizado, quiero consultar lo presupuestado y ejecutado por cuenta y centro para conocer la diferencia mensual.

**Dependencias:** HU09 y contrato de ejecución de II en TT02.

**Subtareas:**

- [ ] HU10.1 Implementar el adaptador real a II con contexto de empresa/plan/cuenta/centro/periodo, moneda e importe neto, timeout y errores definidos.
- [ ] HU10.2 Construir la consulta mensual con presupuesto, ejecución y diferencia calculada con decimales en el backend.
- [ ] HU10.3 Verificar asientos contabilizados y extornos según el contrato del Motor; distinguir cero confirmado de ejecución no disponible o presupuesto inexistente.

**Aceptación:** el caso de prueba muestra S/1 000 presupuestados, S/100 ejecutados y S/900 de diferencia para ADM y 6361001. La consulta es informativa, mantiene la empresa autorizada y no duplica el libro diario ni bloquea asientos por sobrepresupuesto.
