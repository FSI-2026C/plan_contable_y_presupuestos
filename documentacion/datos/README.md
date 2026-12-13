# Diccionario y catálogo

- [grupo_01C.xlsx](grupo_01C.xlsx): diccionario lógico heredado, conservado para revisión. Descargarlo y abrirlo en una hoja de cálculo para revisar entidades, atributos y relaciones.
- [catalogo_inicial_pcge.csv](catalogo_inicial_pcge.csv): selección inicial de 23 ramas y los nueve ancestros necesarios para la demostracion del Plan Contable General Empresarial (PCGE); las bases 6211, 6352 y 6361 están marcadas para el presupuesto esencial.
- [grupos_cuentas.csv](grupos_cuentas.csv): explica 12, 60 y 61; distingue la rama 90 como configuración empresarial del elemento 9.

Los CSV son tablas de texto que se pueden revisar directamente en GitHub o abrir en una hoja de cálculo. La columna `presupuesto_esencial` utiliza `S` para las bases seleccionadas y `N` para las demás. `preparacion_para_imputar` indica si la rama necesita un detalle empresarial antes de registrar movimientos.

La arquitectura desarrolla cuentas agrupadoras y cuentas empresariales imputables. El comando `cargar_datos_demo` carga el subconjunto esencial con sus ancestros, sobre una empresa de prueba activa y un plan valido.

## Conciliación del diccionario (TT03.1)

Las hojas **Claves y dependencias**, **Tablas de Datos**, **Tablas Referenciales** y **Nombres físicos** del Excel sirven de base para esta conciliación con la [arquitectura](../arquitectura/README.md) y el [acuerdo mínimo de integración](../integracion/minimo-funcional.md). El mapa siguiente queda listo para revisión en TT03.2 y para cotejarlo con la base consolidada.

La revisión incorpora `Diccionario_Estandarizado_Tribu_3_CORREGIDO.xlsx`, compartido para el cotejo. Sus acuerdos A01–A12 figuran «Por validar». Las hojas **Acuerdos**, **Contratos** y **Control de revision** distinguen las claves de intercambio de las decisiones pendientes para implementar.

### Identificadores y relaciones

Las claves de negocio del Excel se conservan como restricciones de unicidad aunque la persistencia local use UUID. Los alias propuestos usan español y `snake_case`. Los códigos son texto para conservar ceros iniciales. Por ejemplo, un plan empresarial `GENERAL` de tipo `01` puede contener una cuenta `6211001` con referencia PCGE `6211` y un `id_cuenta` generado por el backend.

| Entidad del Excel | Clave lógica | Identificación y relaciones propuestas |
| --- | --- | --- |
| `F1M_EMPRESA` | `EmpCod` | `codigo_empresa` de hasta 64 caracteres. El consolidado define una proyección de lectura del maestro ERP (A02/I01). El complemento común propone `fin_comun.empresa`; el integrador debe identificar el maestro existente y aclarar quién puede administrarlo. |
| `F1M_PLAN_CONTABLE` | `EmpCod`, `PlaCod` | `id_plan` UUID. Unicidad por `codigo_empresa` y `codigo_plan` (hasta 24 caracteres). Referencia el `codigo_tipo_plan` de la Tabla 17. |
| `F1M_CUENTA_CONT` | `EmpCod`, `PlaCod`, `CueCod` | `id_cuenta` UUID. Unicidad por `id_plan` y `codigo_cuenta` (1 a 24 dígitos). Referencia `codigo_pcge` y, cuando corresponda, `id_cuenta_padre` del mismo plan. |
| `F1M_CENTRO_COSTO` | `EmpCod`, `CcoCod` | El acuerdo mínimo reutiliza `(codigo_empresa, codigo_centro)` en el maestro consolidado. `codigo_centro` tiene hasta 24 caracteres y su padre se resuelve en la misma empresa. El UUID del diseño anterior requiere confirmación antes de modificar la tabla compartida. |
| `F1M_CUENTA_CENTRO` | `EmpCod`, `PlaCod`, `CueCod`, `CcoCod` | UUID local y unicidad por cuenta y referencia al centro. Resolver la empresa del centro a partir del plan de la cuenta y comprobar que ambas referencias coincidan. |
| `F1T_PRESUPUESTO` | `EmpCod`, `PlaCod`, `PreCod` | `id_presupuesto` UUID. Unicidad por plan y `codigo_presupuesto`, y por plan, año y versión. El diseño admite una sola versión aprobada por plan y año. Conserva `codigo_moneda` como referencia externa. |
| `F1T_TECHO_PRES` | `EmpCod`, `PlaCod`, `PreCod`, `CcoCod` | `id_techo` UUID. Unicidad por presupuesto y referencia al centro de la misma empresa. El techo anual es independiente de la suma asignada. |
| `F1T_PRESUPUESTO_DET` | `EmpCod`, `PlaCod`, `PreCod`, `CcoCod`, `CueCod`, `PreMes` | `id_asignacion` UUID. Unicidad por techo, cuenta y mes. La cuenta debe pertenecer al plan del presupuesto y estar habilitada para el centro del techo. |

El complemento posterior al Excel agrega `fin_comun.usuario` y `fin_comun.usuario_empresa`. Se conservan `codigo_usuario` y el par (`codigo_usuario`, `codigo_empresa`) de la asignación. La relación habilita el acceso junto con los estados del usuario y de la empresa. Los roles `ADM` y `USR` se definen en el usuario. El [SQL de referencia](../integracion/empresa/empresa_usuarios.sql) describe estos nombres y claves para cotejarlos con el integrador.

### Catálogos requeridos

| Catálogo | Identificador | Aplicación |
| --- | --- | --- |
| `F1Z_TIPO_PLAN` | `TplCod` → `codigo_tipo_plan`, texto de dos dígitos | La [Tabla 17 de SUNAT](https://www.sunat.gob.pe/orientacion/amazon/ple/RS-169-2015-SUNAT-PLEver5.pdf) enumera `01`–`07` y `99`. La entrega inicial habilita `01` para PCGE. Confirmar quién mantiene el catálogo compartido. |
| `F1M_PCGE` | `PcgCod` → `codigo_pcge`, texto de 1 a 5 dígitos | Clasificación base PCGE 2019. Para cargar el subconjunto inicial se requieren sus ancestros reales. Los códigos operativos viven en el plan empresarial. |
| `F1Z_NATURALEZA` | `NatCod` → `codigo_naturaleza`, `D` o `H` | Naturaleza habitual de la cuenta. |
| `F1Z_EST_PRES` | `EprCod` → `codigo_estado_presupuesto`, `BOR`, `APR` o `ANU` | Estado del presupuesto. Los periodos contables corresponden al módulo II. |
| `GZZ_MONEDA` (ERP, custodia propuesta a 03C) | `MonCod` → `codigo_moneda`, texto de tres caracteres | El consolidado propone fusionar `F3Z_MONEDA` en `GZZ_MONEDA` (A05) y referenciar allí `PEN` activo. El integrador debe confirmar custodia y tabla física. |

### Cotejo entre el modelo local y el proyecto compartido

El modelo local aprobado el 13/12/2026 está descrito en el
[contrato interno de 01C](../integracion/contrato-interno-01c.md). Las claves y
nombres del proyecto compartido provienen de la inspección de metadatos de
Supabase del 04/12/2026. El cotejo diferencia las claves físicas compartidas de
los UUID que expone el backend local.

| Entidad | Base local de Django | Base compartida observada |
| --- | --- | --- |
| Plan y tipo de plan | `estructura_contable_plancontable`, UUID y unicidad empresa/código; tipo `01` para PCGE según Tabla 17. | `f1.f1m_plan_contable`, PK `(empcod, placod)`, con FK `tplcod` a `f1.f1z_tipo_plan`. |
| Cuenta y PCGE | `F1M_CUENTA_CONT`, UUID y código único por plan; FK a `F1M_PCGE`; naturaleza `D/A` según el contrato local. | `f1.f1m_cuenta_cont`, PK `(empcod, placod, cuecod)`; referencia PCGE `pcgcod` y naturaleza `natcod`. Hay que validar la equivalencia de los códigos de naturaleza antes de intercambiarlos. |
| Centro y habilitación | Centro por empresa/código; habilitación `F1M_CUENTA_CENTRO` con UUID local y unicidad cuenta/centro. | `f1.f1m_centro_costo`, PK `(empcod, ccocod)`; `f1.f1m_cuenta_centro`, PK `(empcod, placod, cuecod, ccocod)`. |
| Presupuesto, techo y asignación | `estructura_contable_presupuesto`, `F1T_TECHO_PRES` y `F1T_PRESUPUESTO_DET` con UUID. La asignación es única por techo/cuenta/mes. | `f1.f1t_presupuesto`, `f1.f1t_techo_pres` y `f1.f1t_presupuesto_det` usan claves de negocio. La última se identifica por empresa, plan, presupuesto, centro, cuenta y mes. |
| Moneda y empresa | El presupuesto guarda el código de moneda; las asignaciones del portal determinan la empresa autorizada. | Existe `erp_catalogos.gzz_moneda` con clave `moncod`. En el proyecto inspeccionado no se encontró el esquema `fin_comun` del portal. |

**Evidencia.** El [PR #81](https://github.com/FSI-2026C/plan_contable_y_presupuestos/pull/81)
contiene la conciliación inicial. Los PR [#105](https://github.com/FSI-2026C/plan_contable_y_presupuestos/pull/105)
y [#108](https://github.com/FSI-2026C/plan_contable_y_presupuestos/pull/108)
materializan cuentas y el incremento presupuestario, respectivamente. La base
local permite avanzar con los UUID aprobados. El integrador aún debe confirmar
las claves que se intercambiarán, el origen de empresa/usuario y la consulta
efectiva de PEN. La inspección del esquema no acredita esos acuerdos ni el
consumo de II/III.

### Dependencias funcionales

- **1FN.** Cuenta, centro y mes tienen campos propios. Cada fila mensual guarda un importe exacto para su combinación de techo, cuenta y mes, con mes de 1 a 12.
- **2FN.** El importe mensual depende de toda la clave de negocio `(id_techo, id_cuenta, mes)`. El monto del techo anual depende de `(id_presupuesto, centro)` y se guarda en su propia entidad.
- **3FN.** La empresa de una cuenta se obtiene del plan. El año, la versión y la moneda de una asignación se obtienen de la cabecera presupuestal por medio del techo. La denominación oficial se obtiene del catálogo PCGE y la cuenta conserva su denominación operativa.
- **BCNF y 4FN.** La revisión de BCNF usa las dependencias y claves candidatas declaradas en el Excel. La unicidad de la versión aprobada es una restricción condicional. Si se incorporan `F1M_AUXILIAR` y `F1M_CUENTA_AUX`, su separación de la habilitación cuenta–centro requiere confirmar que las dos dimensiones sean independientes. Cuenta y mes se conservan juntos en la asignación porque el importe depende de ambos.

### Definiciones pendientes para TT03.2

1. Confirmar con Fabiana y el integrador el esquema o prefijo PostgreSQL y qué componente controla cada migración. La arquitectura de 01C propone `estructura_contable`, el Excel original usaba `fin_structure` y el consolidado propone `finanzas.f1` como espacio lógico (A01). El prefijo lógico `F1` del Excel colisiona con el de 02A según su hoja **Fuentes**.
2. Ratificar la PK de cuentas con Arquitectura (A03/H01/P01). El consolidado propone intercambiar `(EmpCod, PlaCod, CueCod)` mediante I02. Para 02C amplía el código de 20 a 24 caracteres y para 03C propone sustituir `CtaConRef` por `PlaCod` y `CueCod` en el contexto de `EmpCod`. El UUID del cuadro anterior representa la opción de persistencia de la arquitectura de 01C.
3. Cotejar las claves y columnas físicas con el integrador. El consolidado propone consultas o eventos para las referencias entre módulos (A12). La guía mínima contempla una base compartida. Confirmar el límite de FK y escrituras antes de adaptar empresa, usuarios, centros y moneda.
4. Acordar los controles de pertenencia entre empresas y planes, las jerarquías y la auditoría. Una FK simple acredita que existe la fila referenciada. La pertenencia y las reglas entre filas requieren validaciones adicionales. Las migraciones de cada historia materializan las restricciones e índices acordados.

### Propuesta física inicial para TT03.2

**Estado:** antecedente de diseno de TT03.2. Sandra aprueba el [modelo local implementado](../integracion/contrato-interno-01c.md) el 13/12/2026, incluidas auditoria y tablas de #40. El mapeo consolidado y las referencias externas siguen pendientes en #60; las migraciones son la fuente ejecutable y no se mantiene un DDL paralelo.

#### Restricciones propuestas

| Entidad | Restricciones de fila o unicidad | Validaciones que requieren servicio transaccional |
| --- | --- | --- |
| Plan contable | `UNIQUE (codigo_empresa, codigo_plan)`; como máximo un plan activo por empresa; estado A/I; `fecha_fin` nula o no anterior a `fecha_inicio`. Estas reglas ya aparecen en el modelo local `PlanContable`. | Verificar que la empresa exista y esté autorizada; definir con el integrador la referencia física al maestro de empresas. |
| Cuenta contable | `UNIQUE (id_plan, codigo_cuenta)`; código textual de 1–24 dígitos; estado A/I; `fecha_fin` nula o no anterior a `fecha_inicio`. Mantener FK al plan y a la referencia PCGE. | Padre dentro del mismo plan, sin ciclos; impedir que una cuenta agrupadora sea imputable; no cambiar su granularidad si tiene movimientos. |
| Centro de costo | `UNIQUE (codigo_empresa, codigo_centro)`; código textual de hasta 24 caracteres; estado A/I. No añadir fechas de vigencia que el diccionario no define. | Padre, si existe, dentro de la misma empresa; validar que una cuenta y su centro pertenezcan a la misma empresa. |
| Habilitación cuenta–centro | `UNIQUE (id_cuenta, id_centro)` para evitar asociaciones duplicadas. | Comprobar plan, empresa, estado y pertenencia de ambas referencias; evitar una FK que permita asociar entidades de empresas distintas. |
| Presupuesto | `UNIQUE (id_plan, codigo_presupuesto)` y `UNIQUE (id_plan, anio, version)`; estado limitado a BOR/APR/ANU. Índice único parcial para permitir como máximo un presupuesto APR por plan y año. | Comprobar que el plan, año, versión y moneda sean válidos; el catálogo de moneda es externo y su referencia física está pendiente. |
| Techo por centro | `UNIQUE (id_presupuesto, id_centro)`; importe anual `NUMERIC(18,2)` no negativo. | Verificar que el centro pertenezca a la empresa del plan del presupuesto. |
| Asignación mensual | `UNIQUE (id_techo, id_cuenta, mes)`; mes entre 1 y 12; importe `NUMERIC(18,2)` no negativo. | Cuenta del plan correcto, centro habilitado y suma de asignaciones no mayor que el techo; validar y escribir en una transacción con orden de bloqueos consistente. |

Las reglas entre varias filas o tablas —por ejemplo, pertenencia al mismo plan o la suma frente al techo— no deben representarse como un `CHECK` simple. Se validan en servicios transaccionales y con las restricciones de base que sean posibles sin duplicar la regla ni crear un DDL paralelo.

#### Índices candidatos

Las restricciones `UNIQUE` generan índices que también sirven para búsquedas por sus columnas iniciales; no deben duplicarse con índices equivalentes. Candidatos adicionales para revisar con Tania según los listados y filtros de las historias:

| Consulta | Índice candidato | Nota |
| --- | --- | --- |
| Listar cuentas de un plan por estado y código | `(id_plan, estado_registro, codigo_cuenta)` | Confirmar con filtros, orden de listado y `EXPLAIN` sobre consultas representativas. |
| Listar centros de una empresa por estado y código | `(codigo_empresa, estado_registro, codigo_centro)` | La unicidad por empresa/código sigue siendo la clave de negocio. |
| Encontrar habilitaciones de una cuenta o de un centro | Índice de FK para la columna que no inicia el índice único | Django crea índices para FK por defecto; no conservar uno redundante. |
| Listar presupuestos de un plan por año y estado | `(id_plan, anio, estado_presupuesto)` | Evitarlo si el índice de versión aprobada o el plan de consulta ya cubre la consulta. |
| Calcular asignaciones por techo y mes | `(id_techo, mes)` | Candidato adicional al índice único; agregarlo solo si la consulta real lo requiere. |

El orden final y la necesidad de cada índice deben comprobarse con las consultas de HU03, HU08 y HU10 y con `EXPLAIN` en PostgreSQL. No añadir índices de texto, extensiones ni índices duplicados sin evidencia de la consulta que optimizan.

#### Auditoría mínima propuesta

Proponer un registro append-only para las mutaciones relevantes, dentro de la misma transacción de la operación auditada:

| Campo lógico | Contenido |
| --- | --- |
| `id_evento` | UUID del evento de auditoría. |
| `entidad` e `identificador_registro` | Entidad afectada y su identificador estable. |
| `accion` | Acción realizada, por ejemplo, alta, modificación, baja lógica o transición de estado. |
| `codigo_usuario` | Identidad del actor autenticado; confirmar la referencia con el propietario del maestro común. |
| `fecha_hora` | Instante UTC generado por el servidor. |
| `motivo` | Motivo cuando la operación lo requiere, especialmente para anulaciones. |
| `cambios` | JSONB acotado a los campos de negocio necesarios para reconstruir el cambio; excluir contraseñas, tokens y otros secretos. |

Registrar como mínimo cambios de cuentas, centros y transiciones de presupuesto. Confirmar con Tania si se reutilizará un mecanismo compartido o si se añadirá una entidad de auditoría de 01C al diccionario. La tabla, FK del actor, política de retención y protección contra modificaciones deben acordarse antes de materializarse.

#### Confirmaciones necesarias para cerrar TT03.2

- Tania revisa las restricciones y los índices candidatos junto con las consultas que los utilizarán.
- El integrador confirma esquema/prefijo, nombres y columnas físicas, claves compartidas, propiedad de las migraciones y referencias de empresa, centros y moneda.
- Arquitectura confirma la estrategia de identificadores de cuenta y centro frente a los contratos de II/III.
- El equipo acuerda dónde se registra auditoría y cómo se identifica al actor.

Hasta obtener esas confirmaciones, estos elementos son propuestas de diseño. Las entidades se incorporarán al diccionario físico revisado y sus migraciones se implementararán con las historias correspondientes.

### Cuentas persistidas y carga controlada

HU02.1 fue asumida por Sandra por indicacion de la responsable del proyecto. `NodoPcge` usa codigo textual como PK y referencia padre; `CuentaContable` conserva UUID, plan, codigo de 1 a 24 digitos, nombre, referencia PCGE, padre del mismo plan, naturaleza `D` (deudora) o `A` (acreedora), imputabilidad, exigencia de centro, presupuesto, vigencia y estado A/I. Se usan las tablas locales `F1M_PCGE` y `F1M_CUENTA_CONT`; la conciliacion del esquema consolidado con el integrador sigue pendiente.

`crear_cuenta` recibe `codigo_empresa`, `id_plan`, `codigo_cuenta`, `nombre_cuenta`, `codigo_pcge`, `naturaleza` y `fecha_inicio`; opcionalmente `fecha_fin`, `id_padre`, `imputable`, `requiere_centro` y `presupuestable`. El llamador debe autorizar sesion, empresa y rol antes de invocarlo. El servicio valida pertenencia y vigencia, mantiene el prefijo PCGE, reserva el estado A, serializa altas por plan y conserva la unicidad en PostgreSQL. Devuelve una cuenta persistida o `ValidationError` por campo; la futura API de #21 debe adaptarlo al formato comun de errores. No se ha publicado un endpoint de cuentas en esta entrega ni se ha implementado auditoria (#23).

Las habilitaciones apuntan mediante FK a una cuenta real. Las funciones de dimensiones recargan sus datos desde la base; no confian en un objeto que afirme tener un plan, vigencia o estado distintos. Las validaciones mensuales cotejan la base PCGE y el detalle contra esa misma cuenta. El servicio consumidor conserva la responsabilidad de autorizar la empresa/plan de la peticion. La consulta HTTP para II y la interfaz corresponden a #35.

Para cargar datos de demostracion sobre una empresa ya registrada como prueba activa (`empresa_prueba='S'`, `estado_registro='A'`):

```bash
make migrar
cd backend && uv run python manage.py cargar_datos_demo --codigo-empresa EMP-01
```

El comando valida en el CSV las cuatro bases y sus nueve ancestros antes de escribir. Persiste trece nodos PCGE y las cuentas 6211001, 6352001, 6361001 y 1041001, ademas del plan GENERAL y centros ADM/VEN/LOG. Conserva los registros existentes y no modifica datos ajenos; una jerarquia PCGE incompatible produce error y revierte la transaccion. La naturaleza inicial de las cuatro cuentas demo es deudora. Los nodos agrupadores no son cuentas empresariales imputables.

La imagen de Compose incluye el CSV en `/app/datos/catalogo_inicial_pcge.csv`; fuera de Docker se usa la ruta versionada en documentacion. Despues de crear una empresa de prueba y aplicar migraciones, puede ejecutarse:

```bash
docker compose run --rm backend .venv/bin/python manage.py cargar_datos_demo --codigo-empresa EMP-01
```

La empresa, usuarios y maestro compartido de centros conservan el aprovisionamiento acordado con el integrador; este comando no crea otra estructura de identidad ni acredita integracion con II/III. La carga PCGE es un subconjunto de demostracion, no una importacion del catalogo nacional completo.

## Consulta de cuentas (HU03.1)

Las rutas de lectura usan la sesion del portal y validan en cada peticion la asignacion a la empresa y la pertenencia del plan. ADM y USR autorizados pueden consultar. Una cabecera opcional `X-Empresa-ID` debe coincidir con la empresa de la ruta.

- `GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/`: listado paginado.
- `GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/`: detalle por UUID.

Parametros del listado (nombres en espanol):

| Parametro | Uso |
| --- | --- |
| `buscar` | Coincidencia parcial por codigo o nombre, sin distinguir mayusculas; hasta 150 caracteres. Vacio equivale a no filtrar. |
| `estado_registro` | `A` o `I`; omitido devuelve ambos estados. |
| `imputable` | `true` o `false`; permite seleccionar cuentas de operacion o agrupadoras. |
| `pagina` | Entero desde 1; por defecto 1. |
| `tamano_pagina` | Entero de 1 a 100; por defecto 25. |

La respuesta contiene `total`, `pagina`, `tamano_pagina`, `total_paginas` y `resultados`. Se ordena por codigo textual y se conservan ceros iniciales. Si no hay coincidencias, la pagina 1 devuelve total 0, total_paginas 1 y resultados vacios; una pagina fuera del rango devuelve 400, sin sustituir silenciosamente la pagina solicitada. Los parametros desconocidos y filtros invalidos tambien responden 400 con el formato comun por campo.

Cada cuenta distingue `id_cuenta` UUID, `codigo_cuenta` empresarial, `codigo_pcge` base, descripcion PCGE, empresa/plan y padre (UUID y codigo, nulos si no existe), ademas de naturaleza, imputabilidad, exigencia de centro, presupuesto, vigencia y estado. La lectura de cuentas o planes inactivos conserva el historial y no autoriza nuevas imputaciones. No se expone una cuenta cambiando el plan o la empresa de su ruta.

Errores del contrato: 400 solicitud invalida/cabecera contradictoria, 401 sin sesion valida, 403 empresa no autorizada, 404 plan o cuenta fuera del ambito/inexistentes y 503 fallo de base sin detalles internos. El OpenAPI generado y los tipos TypeScript definen las operaciones `listar_cuentas_plan` y `consultar_cuenta_plan`. La aceptacion conjunta del consumidor II sigue en #26.

Se reutiliza el indice unico de `(id_plan, codigo_cuenta)` para acotar al plan y ordenar; no se agregan indices redundantes. La consulta trae plan, PCGE y padre con joins y pagina en SQL: un COUNT y un SELECT de cuentas, sin lecturas adicionales por fila. La busqueda parcial por nombre/codigo puede recorrer las filas del plan; no se promete un indice para esa busqueda ni rendimiento de produccion sin medir volumen y planes de ejecucion reales.

Max puede integrar el listado/detalle en #25 y utilizar la consulta de agrupadoras como apoyo para elegir padre en #21. La API de alta y el catalogo de opciones PCGE completo siguen en #21; no se implementan modificacion, baja ni consulta de dimensiones para II en esta entrega.

## Techos y asignaciones mensuales (HU08.1)

Para la base `/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/` se publican:

| Ruta relativa | Metodo y uso |
| --- | --- |
| `techos/` | GET lista centros con techo, total asignado y saldo; POST crea con `codigo_centro` e `importe_anual`. |
| `techos/{id_techo}/` | GET detalle/totales; PATCH cambia solo `importe_anual`. |
| `techos/{id_techo}/asignaciones/` | GET lista cuentas, mes e importe del techo. |
| `techos/{id_techo}/asignaciones/{id_cuenta}/{mes}/` | PUT fija el `importe` absoluto; 201 al crear y 200 al reemplazar o repetir. |

Los importes son cadenas decimales, por ejemplo `"1000.00"`, con hasta 16 posiciones enteras y dos decimales. Se rechazan floats JSON y redondeo implicito. Mes entre 1 y 12; el anio proviene del presupuesto y se verifica vigencia de plan/cuenta al primer dia del mes. Se consulta la cuenta persistida, su pertenencia al plan, su detalle PCGE y su habilitacion para el centro.

La escritura requiere sesion, empresa/plan autorizados, CSRF y estado BOR. Ambos roles contables ADM/USR pueden operar en su empresa asignada. No se aceptan identificadores reservados, estado ni actor en el cuerpo. Los errores respetan el formato comun: 400 para validaciones, 401/403 para acceso, 404 para referencias fuera del contexto, 409 para techo duplicado/excedido/insuficiente o presupuesto no editable, y 503 para fallo de base.

El techo no puede quedar por debajo de la suma asignada. Los servicios bloquean plan, presupuesto, techo existente, centro, cuenta y habilitacion en ese orden; validan y escriben dentro de una transaccion. Cada alta/cambio real genera auditoria en la misma transaccion. Repetir el mismo PUT no suma otra vez ni crea otro evento. Para retirar una asignacion en BOR se fija `"0.00"`; no hay borrado fisico en esta API.

Los totales `total_asignado` y `saldo_disponible` se calculan con decimales en el servidor. Las lecturas conservan presupuestos APR/ANU y referencias inactivas; no autorizan nuevas escrituras. No se exponen endpoints de aprobacion ni se valida ejecucion real de II en esta entrega. Max integra #42 con este contrato y Joaquin verifica #43; Sharon conserva #44.

El [contrato interno aprobado](../integracion/contrato-interno-01c.md) documenta las tablas reales, el mecanismo `auditoria.registrar_evento` y los pendientes externos de TT02/TT03.
