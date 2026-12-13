# Centros de costo y habilitación por cuenta

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU05.1   | Joselin   | Alta · 5    |
| HU05.2   | Max       | Alta · 5    |
| HU05.3   | Diego     | Media · 3   |
| HU06.1   | Joselin   | Media · 3   |
| HU06.2   | Max       | Media · 3   |
| HU06.3   | Joselin   | Media · 3   |

## HU05 · Disponer de centros de costo válidos por empresa

**Historia:** como usuario autorizado, quiero consultar y mantener los centros de costo en 01C para distribuir gastos de la empresa; II y III utilizan las mismas referencias compartidas.

**Dependencias:** La implementación parte del diccionario de centros de TT03 y del contexto de empresa de HU01. No requiere esperar cuentas o presupuestos completos. Max integra la API de HU05.1 cuando Sharon publique el backend y el contrato OpenAPI coordinado con Tania; hasta entonces su PR permanece en Draft. Concretar con II/III las referencias compartidas.

**Subtareas:**

- [ ] HU05.1 Implementar en 01C la persistencia y la API del maestro compartido de centros de costo por empresa: listar, consultar, crear, editar e inactivar. Conservar los nemotécnicos del diccionario y utilizar alias físicos en español; validar código único por empresa, estado, pertenencia y jerarquía cuando corresponda, sin inventar columnas de vigencia ajenas al modelo acordado. Mantener referencias históricas y publicar la consulta para 02C y 03C. Preparar ADM, VEN y LOG como datos de demostración identificados. Tania coordina con Max, Fabiana y los consumidores de II/III las rutas, cuerpos, respuestas, autenticación, contexto de empresa y errores. Sharon genera el contrato implementado en OpenAPI a partir de DRF mediante `make contrato`, regenera los tipos y verifica `make contrato-check`; no edita a mano el esquema generado. Su PR tiene base `develop`.
- [ ] HU05.2 Construir en 01C la pantalla de centros de costo de la empresa seleccionada: listado, consulta, selección, alta, edición e inactivación con confirmación. Integrar la API de HU05.1, mostrar validaciones y estados de carga, vacío y error, y conservar la consulta de centros inactivos. Enlazar la pantalla desde el portal integrador sin crear otro mantenimiento de centros. Max puede preparar pantallas en paralelo con respuestas simuladas claramente identificadas, pero mantiene el PR en Draft hasta que esté publicado el contrato coordinado con Tania en OpenAPI y estén disponibles las API necesarias. Después integra el backend real, regenera el cliente tipado y verifica el recorrido antes de solicitar revisión. El PR tiene base `develop`; la publicación se realiza después mediante `develop → main`.
- [ ] HU05.3 Verificar permisos, acceso cruzado y conservación de referencias al desactivar un centro; actualizar auditoría y contrato.

**Aceptación:** 01C mantiene un único maestro de centros por empresa; 02C y 03C utilizan sus mismas referencias. La pantalla y la API permiten consultar, crear, editar e inactivar centros de la empresa autorizada, rechazan códigos duplicados y referencias cruzadas, y conservan el historial. La consulta de consumo se acuerda con II y III.

**Asignación del 13/11/2026:** Tania conserva HU05.1 y Max recibe HU05.2. Diego conserva HU05.3 para comprobar permisos, aislamiento y referencias históricas. El mantenimiento de centros se implementa una sola vez en 01C y se enlaza desde el portal.

**Actualización del 24/11/2026:** Sandra reasigna HU05.1 a Joselin Sharon. Implementa persistencia, servicios de validación, API y pruebas; Tania conserva la coordinación y revisión del contrato. Puede comenzar por el maestro de centros sin esperar cuentas o presupuestos. El mapeo físico se concreta con Fabiana y el integrador antes de crear migraciones compartidas. Max y Diego conservan sus tareas; la asignación no acredita implementación.

## HU06 · Habilitar centros para las cuentas

**Historia:** como usuario autorizado de la empresa, quiero definir qué centros se pueden utilizar con una cuenta para que los gastos y presupuestos usen dimensiones válidas.

**Dependencias:** HU03 y HU05.

**Subtareas:**

- [x] HU06.1 Implementar la relación cuenta–centro y sus restricciones de pertenencia, vigencia y unicidad.
- [x] HU06.2 Implementar la interfaz local de habilitación y la consulta HTTP de dimensiones por fecha de operación (`GET/POST .../cuentas/{id_cuenta}/dimensiones/`) utilizando las reglas de HU06.1. La adopción por II permanece pendiente en #26.
- [x] HU06.3 Probar asociaciones duplicadas, centros de otra empresa, referencias inactivas y exigencia de centro para gastos presupuestables.

### HU06.3 · Validación de cuenta y centro de costo

La relacion usa una FK a CuentaContable y el servicio recarga la cuenta persistida; comprueba estado, imputabilidad y vigencia de la cuenta; deriva la empresa autorizada desde su plan contable y valida que el centro pertenezca a esa empresa, esté activo y habilitado para la cuenta. No se presupone una fecha de vencimiento del centro.

| Caso                            | Preparación y acción                                                                       | Resultado esperado                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Asociación duplicada            | Crear una habilitación cuenta–centro válida e intentar crearla de nuevo.                   | Rechazar el duplicado y conservar una sola asociación.                       |
| Centro de otra empresa          | Intentar habilitar para la cuenta un centro perteneciente a otra empresa.                  | Rechazar la asociación sin guardar una referencia cruzada.                   |
| Centro inactivo                 | Intentar una nueva habilitación con un centro cuyo estado es I.                            | Rechazarla; conservar las referencias históricas ya registradas.             |
| Gasto presupuestable sin centro | Crear una asignación para una cuenta de gasto presupuestable sin centro habilitado.        | Rechazar la operación.                                                       |
| Cuenta que no exige centro      | Registrar una cuenta que no exige dimensión sin enviar centro y luego enviar uno inválido. | Permitir omitirlo; validar empresa, estado y habilitación si se proporciona. |
| Presupuesto sin centro          | Intentar asignar presupuesto sin centro habilitado.                                        | Rechazar la asignación, pues el presupuesto siempre requiere centro.         |

La suite automatizada en PostgreSQL cubre alta, duplicados, centros ajenos e inactivos, vigencia e imputabilidad de la cuenta, dimensión opcional, exigencia para gasto presupuestable y presupuesto, y dos altas simultáneas de la misma relación.

**Aceptación:** los gastos presupuestables exigen un centro habilitado; las demás cuentas validan el centro si se envía. El presupuesto siempre exige centro. La contrapartida bancaria de la demostración puede utilizarse sin centro; el auxiliar permanece vacío.

