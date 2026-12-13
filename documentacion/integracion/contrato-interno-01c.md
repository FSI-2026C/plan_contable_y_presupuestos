# Contrato y modelo local aprobados de 01C

**Estado:** aprobado por Sandra, responsable de producto de 01C, el 13/12/2026. Esta decision fija el desarrollo interno y reemplaza la espera de conformidad interna de las propuestas TT02.3, TT02.5 y TT03.2. La adopcion efectiva de II/III y el mapeo fisico consolidado siguen pendientes; no se atribuye su aceptacion a esta decision.

## Identificadores y propiedad

- Empresa: `codigo_empresa` textual de hasta 64 caracteres, obtenido del maestro comun autorizado.
- Plan: `id_plan` UUID y clave de negocio empresa/codigo_plan. Se admite un plan activo por empresa y se conservan los anteriores.
- Cuenta: `id_cuenta` UUID estable y codigo empresarial inmutable de 1 a 24 digitos. Se conserva la referencia PCGE de 1 a 5 digitos y el padre del mismo plan. Naturaleza local D (deudora) o A (acreedora).
- Centro: empresa/codigo_centro de hasta 24 caracteres. Se reutiliza el maestro existente sin introducir otro UUID ni columnas de vigencia.
- Presupuesto, techo y asignacion: UUID locales; unicidad por plan/codigo y plan/anio/version, por presupuesto/centro, y por techo/cuenta/mes, respectivamente.
- 01C controla sus migraciones y las escrituras de cuentas, habilitaciones y presupuestos. Los consumidores no escriben directamente sus tablas. Se conservan los maestros comunes de empresa/usuario y centros; el integrador debera comunicar cualquier cambio de ubicacion.

## Contrato de acceso y consulta

La version implementada se publica desde DRF en [OpenAPI](../contratos/openapi.yaml), con tipos TypeScript generados. Sus rutas y campos son la referencia para consumir el incremento actual. No se edita el contrato generado a mano.

Se reutilizan la cookie de sesion del portal y la validacion de empresa autorizada. `X-Empresa-ID`, si se envia, debe coincidir con la ruta y no sustituye la comprobacion en servidor. Las escrituras exigen CSRF. ADM mantiene empresas, usuarios, asignaciones de acceso y centros; ADM y USR autorizados usan las operaciones contables de sus empresas.

Las consultas publicadas de planes, cuentas, centros y presupuestos mantienen el contexto de empresa/plan. Las cuentas y los presupuestos historicos permanecen consultables; una cuenta o centro inactivo no habilita nuevas operaciones. El detalle distingue UUID, codigo empresarial, base PCGE y dimension.

La consulta local de dimensiones por fecha de operacion esta implementada en `GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/dimensiones/`; `POST` en la misma ruta habilita un centro enviando `codigo_centro` y `fecha_operacion`. La respuesta incluye los atributos de la cuenta y los centros habilitados y activos para esa fecha. La conformidad del consumidor II se registra en #26 y sigue pendiente. La consulta de movimientos/ejecucion que debe ofrecer II y sus errores se concretan en #58. La existencia de OpenAPI en I no demuestra que II o III lo esten consumiendo.

Para cambios concurrentes se fija el punto de corte ya aprobado: II valida cuentas/centros antes de su transaccion local y conserva las referencias utilizadas. Una baja posterior no invalida una contabilizacion basada en esa validacion. Si la consulta obligatoria falla, no se contabiliza; al reintentar se valida de nuevo. No se presupone una transaccion distribuida. La implementacion y comprobacion de este comportamiento en II siguen pendientes.

## Modelo fisico del incremento local

| Entidad | Tabla implementada | Clave y relaciones |
| --- | --- | --- |
| Plan | `estructura_contable_plancontable` | UUID; empresa/codigo_plan unicos y un activo por empresa. |
| PCGE | `F1M_PCGE` | Codigo textual y padre PCGE. |
| Cuenta | `F1M_CUENTA_CONT` | UUID; FK al plan, PCGE y padre; plan/codigo unicos. |
| Centro compartido | `F1M_CENTRO_COSTO` | Clave existente `EmpCod`/`CcoCod`; no se crea otra tabla. |
| Habilitacion | `F1M_CUENTA_CENTRO` | UUID; FK a cuenta/plan y codigo del centro validado en su empresa. |
| Presupuesto | `estructura_contable_presupuesto` | UUID; FK al plan; estados BOR/APR/ANU; un APR por plan/anio. |
| Techo | `F1T_TECHO_PRES` | UUID; FK al presupuesto y codigo del centro. |
| Asignacion | `F1T_PRESUPUESTO_DET` | UUID; FK al techo/cuenta y mes 1-12. |
| Auditoria | `F1T_AUDITORIA` | UUID; entidad, identificador, accion, codigo_usuario, creado_en, motivo y cambios JSON. |

Se conservan los nombres reales existentes de plan y presupuesto para evitar renombrar tablas con referencias ya publicadas. Los nombres logicos del Excel se cotejan con estas tablas; no se presentan como tablas consolidadas ya confirmadas. La empresa se deriva del plan; las referencias compartidas se validan antes de escribir, sin crear FK hacia un catalogo de otro modulo no confirmado. #60 conserva la conciliacion con el integrador.

Se reutilizan las PK, FK e indices unicos. No se duplican indices que ya cubre el prefijo de una unicidad. Las FK locales conservan proteccion de borrado y los codigos de negocio permanecen texto. Los limites entre filas se controlan mediante servicios transaccionales y bloqueos.

## Importes, estado y concurrencia

Los importes usan `NUMERIC(18,2)` y se envian/devuelven como texto decimal. Se rechazan floats JSON, importes negativos, no finitos y precision excesiva. PEN es la moneda del alcance; el adaptador de moneda actual es simulado y la conexion al catalogo real de III sigue pendiente en #39/#60, sin crear un catalogo paralelo.

Solo BOR admite escrituras de techos/asignaciones. El techo no puede reducirse por debajo de lo asignado y la suma de todas las cuentas/meses de un centro no puede superarlo. El PUT mensual reemplaza el importe absoluto por su clave; repetirlo no duplica filas, importes ni eventos de cambio.

Las escrituras de #40 usan el orden de bloqueo plan, presupuesto, techo existente, centro, cuenta y habilitacion. La aprobacion/anulacion de #44 debe respetar ese orden al compartir contexto y bloquear el presupuesto antes de cambiar el estado. La vigencia de la asignacion se comprueba al primer dia del mes del anio presupuestado, no contra una fecha elegida por el navegador.

## Auditoria minima reutilizable

`auditoria.registrar_evento` registra actor autenticado, accion, instante UTC del servidor y campos de negocio elegidos por el servicio dentro de su misma transaccion. No se copia el cuerpo HTTP ni se incluyen credenciales o tokens. El actor es una referencia textual al maestro comun, sin duplicarlo.

Esta entrega registra altas/cambios de techo y asignacion. PostgreSQL rechaza UPDATE y DELETE de eventos mediante un trigger; las credenciales operativas de despliegue deberan restringir DDL/TRUNCATE y administracion de permisos. No hay una API de edicion de eventos ni politica de purga automatica en esta entrega.

#23 debe conectar el mecanismo a cuentas; #39 debe comprobar la auditoria de cabeceras y moneda real; #31 debe conectar los cambios de centros y #33 conserva su comprobacion; #44 debe registrar aprobacion/anulacion y motivo. No se atribuyen eventos a operaciones que aun no llaman al mecanismo.

## Pendientes externos y siguientes partes

- #26/#35/#57: consumo y conformidad de cuentas/dimensiones con II, incluida la ruta de dimensiones que todavia falta implementar.
- #58/#48: contrato y adaptador de ejecucion real de II, periodos, extornos y errores.
- #60/#39: mapeo consolidado de maestros y consulta real de PEN con III/integrador.
- #69-72: recorrido real III-II-I con referencias, presupuesto aprobado y evidencia.

Estas comprobaciones se mantienen abiertas. Las decisiones internas de este documento permiten continuar 01C sin esperar respuestas externas y no acreditan la adopcion de los demas equipos.
