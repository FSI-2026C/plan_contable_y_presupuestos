# Cuentas y acceso por empresa

[Volver al índice de planificación](../planificacion.md)

## Encargados propuestos

Asignación aprobada; consultar el seguimiento de su ejecución en GitHub Projects. Los criterios y el resumen de cargas están en la [propuesta de reparto](reparto.md).

| Subtarea | Encargado | Complejidad |
| -------- | --------- | ----------- |
| HU01.1   | Tania     | Alta · 5    |
| HU01.2   | Max       | Alta · 5    |
| HU01.3   | Joaquín   | Media · 3   |
| HU02.1   | Sandra     | Alta · 5    |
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

## HU01 · Portal común y acceso a empresa y plan

**Historia:** como usuario autorizado de la tribu contable, quiero iniciar sesión en un portal común, seleccionar mi empresa y abrir los módulos I, II y III; dentro de 01C selecciono mi plan para trabajar con sus datos autorizados.

**Dependencias:** TT01 para la ejecución local y la estructura común de empresa/usuario definida por Sandra. El portal puede iniciarse sin esperar cuentas, presupuestos ni el resto de módulos; la integración del plan conserva TT03.1–TT03.2. Max depende del contrato OpenAPI y de las API de Tania para terminar la integración; mientras tanto prepara su trabajo en Draft.

**Subtareas:**

- [ ] HU01.1 Implementar el backend del portal común de 01C, 02C y 03C: autenticación, inicio/cierre y validación de sesión; API de empresas, usuarios y asignaciones usuario–empresa con alias en español y roles generales ADM/USR. Solo ADM administra empresas, usuarios, roles y asignaciones; ambos roles utilizan las funciones contables de sus empresas asignadas. Conservar el plan local y su migración, el contexto autorizado de empresa/plan y el manejador común de errores de negocio con `error.codigo`, `mensaje` y `campos`. Publicar el contrato para que los módulos validen sesión y empresa sin duplicar el login. Tania coordina con Max, Fabiana y los consumidores de II/III las rutas, cuerpos, respuestas, autenticación, contexto de empresa y errores. Publica el contrato implementado en OpenAPI a partir de DRF mediante `make contrato`, regenera los tipos y verifica `make contrato-check`; no edita a mano el esquema generado. Su PR tiene base `develop`.
- [ ] HU01.2 Construir el frontend del portal común: login y cierre de sesión; selección de empresa autorizada; botones hacia los módulos I, II y III; pantallas ADM para empresas, usuarios y asignaciones; contexto de empresa y plan y cliente tipado. Integrar el backend de HU01.1, mostrar carga, vacío y errores y manejar vencimiento y limpieza de sesión sin guardar credenciales en localStorage ni incluirlas en enlaces. Los módulos reciben y validan la misma identidad y empresa; los botones no sustituyen la validación del backend. Max puede preparar pantallas en paralelo con respuestas simuladas claramente identificadas, pero mantiene el PR en Draft hasta que Tania publique el contrato en OpenAPI y estén disponibles las API necesarias. Después integra el backend real, regenera el cliente tipado y verifica el recorrido antes de solicitar revisión. El PR tiene base `develop`; la publicación se realiza después mediante `develop → main`.
- [ ] HU01.3 Probar usuario sin sesión, acceso permitido y denegado, roles ADM/USR, cambio de empresa, limpieza de sesión y diferencias entre ruta y contexto autorizado; comprobar también el acceso directo a las API.

**Aceptación:** El portal permite iniciar sesión, elegir una empresa autorizada y abrir los módulos I, II y III; dentro de 01C se conserva la selección de plan. ADM administra empresas, usuarios y asignaciones; USR no puede ejecutar esas operaciones, incluso invocando la API directamente. Ambos roles utilizan las funciones contables de sus empresas asignadas. Cambiar identificadores no permite leer ni modificar datos ajenos. La sesión y la empresa se validan también en los backends de los módulos. El plan inicial se materializa con el modelo de esta historia y los datos de demostración de TT03.

**Asignación del 13/11/2026:** Sandra encarga HU01.1 a Tania y HU01.2 a Max. Se amplían las tarjetas existentes con el portal común; no se crean tareas duplicadas. Los 5 puntos iniciales de cada tarjeta quedan como referencia pendiente de reestimar por la ampliación. Fabiana conserva TT03.2 y sus demás tareas de arquitectura y contratos.

## HU02 · Crear una cuenta contable

**Historia:** como Responsable contable, quiero crear cuentas del plan empresarial a partir de su referencia PCGE para utilizarlas en operaciones válidas.

**Dependencias:** HU01 y catálogo/identificadores definidos en TT03.1–TT03.2; la carga de TT03.3 acompaña la implementación de sus modelos.

**Subtareas:**

- [x] HU02.1 Implementar el modelo, migración y servicio de alta con UUID, código de texto numérico, referencia PCGE y restricción de unicidad por plan.
- [ ] HU02.2 Implementar la API de creación y el formulario con selección de referencia y padre, usando los servicios de HU02.1 y el manejador común de HU01.1; permitir solo campos explícitos del cuerpo y resolver empresa, plan y estado reservado en el servidor.
- [ ] HU02.3 Verificar longitud máxima de 24 dígitos, prefijo compatible, padres válidos, naturaleza, vigencia, cuenta agrupadora frente a imputable y dos altas simultáneas del mismo código.
- [ ] HU02.4 Registrar actor, instante y acción mediante el mecanismo de auditoría definido en TT03 y documentar la respuesta y sus errores en OpenAPI.

**Aceptación:** una cuenta válida se crea en estado A y se recupera dentro del plan autorizado; un código duplicado se rechaza también bajo concurrencia; el usuario recibe un error útil y nunca una confirmación falsa. La granularidad y los ancestros cumplen la arquitectura.

## HU03 · Buscar y consultar cuentas

**Historia:** como usuario con permiso de consulta, quiero encontrar cuentas y revisar sus datos para seleccionar referencias correctas.

**Dependencias:** HU02.

**Subtareas:**

- [x] HU03.1 Implementar listado paginado, búsqueda por código/nombre, filtros de estado y consulta individual, con lecturas e índices pertinentes.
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

## Entrega de HU02.1

Sandra asume e implementa modelo, migraciones y servicio de alta de cuentas por indicacion de la responsable del proyecto. La entrega conserva la autoria de los cambios de Tania en el portal y de Sharon en dimensiones. Los campos y el servicio se documentan en [datos](../datos/README.md). HU02.2 conserva API/formulario para Max; HU02.3 conserva la verificacion independiente de Joaquin y HU02.4 la auditoria de Sharon. La historia HU02 completa sigue pendiente de esas partes.

## Entrega de HU03.1

Sandra implementa listado paginado, busqueda por codigo/nombre, filtros de estado/imputabilidad y detalle por UUID, con sesion y aislamiento de empresa/plan. La consulta incluye cuentas/planes historicos y reutiliza el indice unico y joins para evitar lecturas por fila. El contrato generado documenta la respuesta paginada y sus errores; [datos](../datos/README.md#consulta-de-cuentas-hu031) explica parametros y alcance. La interfaz de Max (#25) y la validacion de contrato con II (#26) conservan sus tareas; esta entrega no cierra HU03 completa.
