# Orden del trabajo y dependencias

[Volver al índice de planificación](../planificacion.md)

| Hito                            | Tarjetas                                               | Resultado que se demuestra                                                  |
| ------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Preparación                     | TT01, acuerdos iniciales de TT02 y diccionario de TT03 | Entorno verificable, diccionario alineado y contratos mínimos identificados |
| Primer entregable: cuentas      | HU01–HU04                                              | Acceso por empresa y plan, alta, consulta, modificación y baja lógica       |
| Segundo entregable: centros     | HU05–HU06                                              | Centros válidos y habilitación de dimensiones por cuenta                    |
| Tercer entregable: presupuestos | HU07–HU09                                              | Borrador anual en PEN, distribución mensual, aprobación y anulación         |
| Integración funcional           | HU10, TT05                                             | Comparación con ejecución real y recorrido III → II → I                     |
| Entrega final                   | TT06                                                   | Arranque reproducible, documentación vigente y recuperación comprobada      |
| Calidad durante todos los hitos | TT04                                                   | Reglas, permisos, concurrencia y contratos verificados en cada entrega      |

Los hitos indican resultados; no obligan a realizar todo en serie. Después del contexto de empresa y plan pueden avanzar en paralelo las cuentas, los centros y la cabecera del presupuesto. La distribución presupuestal necesita sus referencias completas.

```mermaid
flowchart TD
    T1["TT01 · Consolidar la base"] --> H1["HU01 · Acceso por empresa y plan"]
    T2["TT02 · Acuerdos iniciales de identidad"] --> H1
    T3["TT03 · Diccionario y referencias iniciales"] --> H1
    H1 --> H2["HU02 · Crear cuentas"]
    H2 --> H3["HU03 · Consultar cuentas"]
    H3 --> H4["HU04 · Modificar y desactivar"]
    H1 --> H5["HU05 · Centros válidos"]
    H3 --> H6["HU06 · Habilitar cuenta y centro"]
    H5 --> H6
    H1 --> H7["HU07 · Presupuesto borrador en PEN"]
    H7 --> H8["HU08 · Techos y asignaciones"]
    H6 --> H8
    H8 --> H9["HU09 · Aprobar y anular"]
    H9 --> H10["HU10 · Comparar ejecución"]
    T2B["TT02 · Contratos de uso, moneda y ejecución"] --> H10
    T2B --> H4
    T2B --> H7
    H10 --> T5["TT05 · Demostración I, II y III"]
    H4 --> T5
    T5 --> T6["TT06 · Entrega y operación"]
    T4["TT04 · Calidad transversal"] -.-> H3
    T4 -.-> H9
    T4 -.-> T5
```

TT02 contiene acuerdos distintos: identidad habilita HU01; moneda habilita HU07; uso histórico condiciona la baja de HU04; ejecución habilita HU10. Registrar cada bloqueo concreto para no paralizar tareas que pueden avanzar. Los contratos y las simulaciones permiten desarrollar partes en paralelo, pero la integración final requiere servicios reales.

TT03 define primero el diccionario y las referencias. Sus cargas ejecutables se completan a medida que HU01, HU02 y HU05 incorporan los modelos necesarios. No se exige cerrar toda TT03 antes de empezar esas historias; se comprueba el punto de dependencia correspondiente.
