# Cuentas y acceso por empresa

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU01.1   | Fabiana   | Alta · 5    |
| HU01.2   | Diego     | Alta · 5    |
| HU01.3   | Joaquín   | Media · 3   |
| HU02.1   | Tania     | Alta · 5    |
| HU02.2   | Max       | Alta · 5    |
| HU02.3   | Joaquín   | Media · 3   |
| HU02.4   | Joselin   | Media · 3   |
| HU03.1   | Sandra    | Alta · 5    |
| HU03.2   | Max       | Alta · 5    |
| HU03.3   | Fabiana   | Baja · 2    |
| HU04.1   | Tania     | Alta · 5    |
| HU04.2   | Joselin   | Alta · 5    |
| HU04.3   | Max       | Media · 3   |
| HU04.4   | Tania     | Alta · 5    |

## HU01 · Trabajar en una empresa y plan autorizados

**Historia:** como usuario autorizado, quiero seleccionar mi empresa y plan para trabajar con sus datos respetando mis permisos.

**Dependencias:** TT01, acuerdo de identidad/empresa de TT02 y definición de plan de TT03.1–TT03.2.

**Subtareas:**

- [ ] HU01.1 Integrar la autenticación y el acceso por empresa acordados con el ERP; implementar el plan local y su migración, los permisos Consulta/Responsable contable y el manejador común de errores de negocio con `error.codigo`, `mensaje` y `campos`.
- [ ] HU01.2 Preparar el contexto de empresa y plan, navegación y cliente tipado con credenciales/contexto según TT02.1; conservar el token corto en memoria y manejar vencimiento, renovación o nuevo acceso y limpieza de sesión sin registrar credenciales ni guardarlas en localStorage.
- [ ] HU01.3 Probar usuario sin sesión, acceso permitido y denegado, cambio de empresa y diferencias entre ruta y contexto autorizado.

**Aceptación:** solo se muestran empresas y planes autorizados; cambiar identificadores no permite leer ni modificar datos ajenos; Consulta no escribe. Se utiliza el contrato corporativo de identidad y empresas. El plan inicial se materializa con el modelo de esta historia y los datos de demostración de TT03.

## HU02 · Crear una cuenta contable

**Historia:** como Responsable contable, quiero crear cuentas del plan empresarial a partir de su referencia PCGE para utilizarlas en operaciones válidas.

**Dependencias:** HU01 y catálogo/identificadores definidos en TT03.1–TT03.2; la carga de TT03.3 acompaña la implementación de sus modelos.

**Subtareas:**

- [ ] HU02.1 Implementar el modelo, migración y servicio de alta con UUID, código de texto numérico, referencia PCGE y restricción de unicidad por plan.
- [ ] HU02.2 Implementar la API de creación y el formulario con selección de referencia y padre, usando los servicios de HU02.1 y el manejador común de HU01.1; permitir solo campos explícitos del cuerpo y resolver empresa, plan y estado reservado en el servidor.
- [ ] HU02.3 Verificar longitud máxima de 24 dígitos, prefijo compatible, padres válidos, naturaleza, vigencia, cuenta agrupadora frente a imputable y dos altas simultáneas del mismo código.
- [ ] HU02.4 Registrar actor, instante y acción mediante el mecanismo de auditoría definido en TT03 y documentar la respuesta y sus errores en OpenAPI.

**Aceptación:** una cuenta válida se crea en estado A y se recupera dentro del plan autorizado; un código duplicado se rechaza también bajo concurrencia; el usuario recibe un error útil y nunca una confirmación falsa. La granularidad y los ancestros cumplen la arquitectura.

## HU03 · Buscar y consultar cuentas

**Historia:** como usuario con permiso de consulta, quiero encontrar cuentas y revisar sus datos para seleccionar referencias correctas.

**Dependencias:** HU02.

**Subtareas:**

- [ ] HU03.1 Implementar listado paginado, búsqueda por código/nombre, filtros de estado y consulta individual, con lecturas e índices pertinentes.
- [ ] HU03.2 Construir listado y detalle con cliente tipado, estados de carga, vacío y error, y navegación entre páginas.
- [ ] HU03.3 Comprobar aislamiento por empresa/plan, campos publicados y contrato de consulta con el consumidor de II.

**Aceptación:** búsqueda y filtros conservan el contexto autorizado; el detalle distingue UUID, código de cuenta y base PCGE; una cuenta fuera del ámbito visible no se expone. La API documentada sirve al frontend y a los consumidores autorizados.

## HU04 · Modificar y desactivar cuentas conservando su historial

**Historia:** como Responsable contable, quiero corregir campos permitidos y desactivar cuentas para mantener el plan sin invalidar movimientos existentes.

**Dependencias:** HU03 y acuerdo de uso histórico/cambios concurrentes con II en TT02 para cerrar la baja integrada.

**Subtareas:**

- [ ] HU04.1 Implementar modificación con código inmutable, validación de fechas, jerarquía sin ciclos y control transaccional de cambios sobre el plan.
- [ ] HU04.2 Implementar baja lógica y comprobación de dependencias locales y externas, con timeout y manejo explícito de indisponibilidad; aplicar la política acordada de fecha efectiva/revisión sin mantener bloqueos locales durante consultas HTTP lentas.
- [ ] HU04.3 Integrar edición y confirmación de desactivación en la interfaz; conservar consulta de cuentas inactivas y mostrar conflictos.
- [ ] HU04.4 Probar ciclos, padre de otro plan, cambios simultáneos, uso histórico y fallo de II; registrar auditoría.

**Aceptación:** DELETE responde 405 y la baja conserva el historial; el código conserva su identidad, las modificaciones inválidas se rechazan y los movimientos históricos siguen siendo interpretables. Si una comprobación externa obligatoria falla, la baja no se confirma. La política acordada evita presentar una consulta remota seguida de escritura local como garantía de transacción distribuida.
