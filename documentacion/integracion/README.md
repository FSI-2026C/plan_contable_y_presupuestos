# Alcance de entrega e integración

## Decisión vigente de Sandra — 13/12/2026

01C entrega su propia web con frontend, backend y PostgreSQL. La integración operativa con II/III y la conciliación con su base consolidada quedan fuera de esta entrega. Se mantienen el [modelo y contrato local](contrato-interno-01c.md), las migraciones y los tipos generados desde DRF. Utilizar Supabase como alojamiento PostgreSQL propio sería una decisión de despliegue distinta; no obliga a integrar otros módulos.

| Se mantiene para la entrega | Queda fuera de esta entrega |
| --- | --- |
| Login, empresas, usuarios, permisos y selección de empresa/plan en 01C | Sesión compartida, redirección y aceptación en los backends de II/III |
| Cuentas, edición/baja local, centros y habilitaciones | Comprobación remota de uso histórico y conciliación física con el integrador |
| Presupuestos, techos, asignaciones y transiciones de aprobación/anulación | Recorrido real III → II → I, asientos ajenos y sus reintentos |
| Consulta presupuesto/ejecución con una entrada simulada explícita | Adaptador real al motor contable de II y consulta real del catálogo de III |
| Pruebas existentes, CI y comprobación básica de lo que se implementa | Tarjetas separadas de ampliación de pruebas para esta entrega |

Las implementaciones locales pendientes conservan sus tareas y responsables: auditoría (#23), baja de cuentas (#28), interfaz de edición/baja (#29), habilitaciones (#35), aprobación/anulación y sus pantallas (#44–#46), entrada simulada de ejecución (#48) y consulta mensual (#49). Esta lista define el alcance conservado; no afirma que todas estén terminadas. El alta/edición de cuentas conserva código estable, empresa autorizada y validaciones locales. La baja conserva historial y referencias locales; no espera una llamada a II.

La ampliación de pruebas en tarjetas separadas (#26, #30, #33, #39, #47, #50, #64 y #66) se retira de la entrega por decisión de Sandra. No se elimina código de pruebas ni se desactiva el CI. Los defectos funcionales o requisitos de implementación identificados allí se mantienen en sus tareas de implementación; la auditoría pendiente de cabeceras BOR de #39 se conserva en #44.

La conciliación externa #60 y los acuerdos/escenarios externos #58 y #69–#72 no bloquean el cierre local. El avance documental de #110 se conserva como antecedente en su rama; no acredita migración ni publicación en Supabase. Las tarjetas retiradas se cierran como fuera de alcance, no como funcionalidad implementada.

Los datos simulados deben identificarse como tales en la demostración. La consulta mensual debe distinguir presupuesto, ejecución simulada y diferencia calculada con decimales; no presentar una simulación como asiento o integración real. La prueba de ejemplo conserva S/1 000 presupuestados, S/100 de ejecución simulada y S/900 de diferencia.

## Antecedentes de la propuesta entre módulos

Los apartados siguientes conservan la propuesta anterior y sus evidencias. Los requisitos de integración externa que describen no son criterios de aceptación de la entrega vigente; prevalece la decisión anterior.

**Decision vigente de 01C (13/12/2026):** Sandra aprueba el [contrato y modelo local](contrato-interno-01c.md). Este documento fija identificadores, reglas, tablas reales, auditoria y contratos internos; la adopcion externa y el mapeo consolidado siguen pendientes en las tareas indicadas. Las propuestas historicas de esta guia se interpretan con esa decision.


Los acuerdos externos descritos en la arquitectura conservan su estado de propuesta hasta confirmar la adopcion; las decisiones internas de 01C estan fijadas en el contrato local. La definición de este complemento se limita a los módulos I (01C), II (02C) y III (03C) de la tribu contable, que utilizarán una base PostgreSQL compartida.

## Guía de integración mínima

La [guía mínima para 01C, 02C y 03C](minimo-funcional.md) concreta una sesión común mediante cookie, la validación de empresa en cada backend, las rutas propuestas, PEN como moneda de demostración y los centros iniciales ADM/VEN/LOG. Conserva los campos del diccionario y evita duplicar los maestros de la base consolidada.

Las definiciones de 01C están publicadas para revisión de los consumidores. La aceptación de II/III para acceso y centros, y el mapeo de tablas físicas del integrador, siguen pendientes de registrar. TT02.1 y TT02.2 deben reflejar ese avance sin marcar como confirmados acuerdos que aún no tienen evidencia.

El seguimiento de cuentas y dimensiones con el módulo II está en [TT02.3](tt02-3-cuentas-dimensiones.md). El documento registra las respuestas de II y mantiene pendientes de aceptación los puntos que debe validar 01C.

## Cotejo con el diccionario consolidado de la tribu

`Diccionario_Estandarizado_Tribu_3_CORREGIDO.xlsx` presenta A01–A12 como acuerdos por validar. Para HU01.1, A02/I01 describe la empresa como un maestro del ERP consultado por 01C, 02C y 03C. P03 pide confirmar el dueño de `EmpCod`, JWT y la autorización por empresa. La guía mínima de 01C propone una sesión por cookie y mantenimiento de empresas por ADM. Antes de publicar el contrato compartido, los responsables deben confirmar quién administra empresas y si el mecanismo entre módulos es el mismo que usa el navegador o un contrato distinto.

El primer incremento del portal comprende inicio y cierre de sesión, identidad y empresas autorizadas. Su contrato de acceso debe comprobar que un usuario con varias empresas pueda elegir una asignada y que el backend consumidor reciba un rechazo para una empresa ajena. La administración de empresas depende además de la autoridad sobre el maestro. Las referencias de cuentas, centros y moneda se detallan en la [conciliación del diccionario](../datos/README.md#conciliación-del-diccionario-tt031).

## Complemento de empresas y usuarios — 13/11/2026

Se conserva la entidad `F1M_EMPRESA` y sus cinco atributos de `grupo_01C.xlsx`: `EmpCod` A(64), `EmpRuc` A(11) obligatorio, `EmpRazSoc` A(200), `EmpPru` S/N y `EmpEstReg` A/I. Se proponen `F1M_USUARIO` y `F1M_USUARIO_EMPRESA` como complemento con las mismas convenciones. No son entidades ya presentes en los tres diccionarios.

Por decisión de Sandra, los alias y nombres físicos de este complemento se definen en español, sin tildes y con snake_case: `fin_comun.empresa`, `fin_comun.usuario` y `fin_comun.usuario_empresa`. `fin_comun` es la ubicación compartida propuesta; el integrador la ajusta si ya existe el maestro de empresa. El documento relaciona `EmpRef` de 03C con `EmpCod` y señala que el diccionario de 02C no declara explícitamente el contexto de empresa.

- [Documento en PDF](empresa/Acuerdo_modelo_comun_empresa.pdf).
- [Fuente editable en LaTeX](empresa/Acuerdo_modelo_comun_empresa.tex).
- [SQL de las tres estructuras](empresa/empresa_usuarios.sql).
- Regenerar el PDF: `make -C documentacion/integracion/empresa` desde la raíz del repositorio. Requiere `pdflatex`; los auxiliares se generan en `/tmp/fsi-company-agreement-latex`.

La versión 3.2.0 incorpora `UsuRol` A(3), alias `rol_usuario`, con valores `ADM` y `USR` y valor inicial `USR`. ADM administra empresas, usuarios, roles y asignaciones; ambos roles utilizan las funciones contables de las empresas asignadas, según las reglas de cada módulo. El rol es general: no se crean roles por módulo o empresa.

El backend común permite iniciar sesión, administrar estas estructuras y consultar el acceso a la empresa que el usuario selecciona en el portal. Cada backend de módulo debe validar la sesión con el componente común y filtrar los datos de la empresa autorizada. La redirección del portal no sustituye esa validación. El frontend de 01C ya consume el portal; la validacion del recorrido con los backends de II/III sigue pendiente.

**Asignación aprobada por Sandra el 13/11/2026:** Tania implementa el backend del portal (HU01.1) y la API de centros de costo de 01C (HU05.1); Max implementa el frontend del portal (HU01.2) y la pantalla de centros (HU05.2). El portal enlaza este mantenimiento, sin duplicarlo. Se mantiene el alcance compartido exclusivamente entre 01C, 02C y 03C. La asignación no acredita implementación. Tania coordina el contrato con Max, Fabiana y II/III y publica OpenAPI; Max mantiene sus PR en Draft hasta integrar la API real. El flujo acordado es `rama de trabajo → develop → main`.

**Actualización del 24/11/2026:** Sandra reasigna HU05.1 (persistencia y API de centros) a Joselin Sharon. Tania mantiene el backend del portal y la coordinación/revisión del contrato de centros con Max, Fabiana y II/III. Sharon genera OpenAPI desde sus serializers/vistas y verifica contrato y tipos con el flujo existente. Max integra la API de Sharon en HU05.2; no se duplican maestros ni se amplía el alcance funcional.

Se conservan los tipos y reglas del maestro de 01C. No se modifican las tablas funcionales de los tres módulos. La integración en la base del compañero sigue pendiente. Sandra encarga a 01C el mantenimiento de centros. Según lo comunicado por Sandra, 03C confirmó el uso de PEN; falta concretar las referencias y el consumo de estos datos en la base compartida, sin crear catálogos paralelos.

## Estado de integración

El contrato local del portal incluye altas, edición e inactivación de empresas, usuarios y asignaciones con sesión ADM y CSRF en escrituras. Los modelos administrativos apuntan a las tablas del SQL de referencia y sus migraciones no crean ni modifican esas tablas. El integrador debe ratificar los nombres físicos y la autoridad de escritura antes de conectar el mantenimiento a la base compartida. El alcance de II/III continúa siendo la consulta de acceso.

| Elemento                      | Alcance de 01C                                                                | Coordinación pendiente                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Empresas                      | Conservar `F1M_EMPRESA` y referenciar su clave `EmpCod`                       | Integrar estructura y adaptar las referencias de los diccionarios                                                |
| Usuarios y acceso por empresa | Añadir `F1M_USUARIO` y `F1M_USUARIO_EMPRESA` según el complemento             | Integrar autenticación, credenciales y permisos de acciones por módulo                                           |
| Cuentas y planes contables    | Definir y mantener cuentas, naturaleza, imputabilidad y pertenencia al plan   | Contrato de consulta/validación con II; acordar cómo se bloquean cambios de cuentas utilizadas                   |
| Centros de costo              | 01C implementa API y pantalla; II y III consumen el mismo maestro por empresa | Concretar referencias y contrato con II/III; no duplicar el mantenimiento                                        |
| Monedas                       | PEN confirmado por III, según lo comunicado por Sandra                        | Referenciar el mismo registro PEN del catálogo de III en la base compartida                                      |
| Operaciones y ejecución       | Consultar ejecución mensual de cuentas/centros                                | II registra asientos y publica netos; III origina el evento de tesorería; acordar identificadores e idempotencia |

### Estado de los acuerdos y rutas (TT02.5)

| Elemento                                | Estado actual        | Alcance o acuerdo                                                                                            | Evidencia y rutas                                                                                                                                         |
| --------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estado del servicio                     | Implementado         | Comprobar disponibilidad del backend y PostgreSQL                                                            | `GET /api/v1/estado/`                                                                                                                                     |
| Sesión y CSRF del portal común          | Implementado         | Inicio, consulta y cierre de sesión mediante cookie de servidor y protección CSRF                            | `GET /api/comun/v1/csrf/`, `POST/GET/DELETE /api/comun/v1/sesion/`; PR #82                                                                                |
| Acceso por empresa                      | Implementado         | Consultar usuario y empresas autorizadas mediante la sesión y `X-Empresa-ID`                                 | `GET /api/comun/v1/acceso/`; PR #82                                                                                                                       |
| Administración del portal (ADM)         | Implementado (local) | Altas, edición e inactivación de empresas, usuarios y asignaciones con sesión ADM y CSRF                     | `/api/comun/v1/empresas/`, `/api/comun/v1/usuarios/`, `/api/comun/v1/asignaciones/`; PR #89 (ratificar tablas físicas con integrador)                     |
| Planes contables de 01C                 | Implementado (local) | Consulta de planes activos y vigentes por empresa autorizada; como máximo un plan activo por empresa         | `GET /api/v1/empresas/{codigo_empresa}/planes/` y `/{id_plan}/`; PR #89                                                                                   |
| Centros de costo por empresa            | Implementado (local) | CRUD e inactivación lógica en 01C sobre `F1M_CENTRO_COSTO`; 02C y 03C consumen el mismo maestro              | `/api/v1/empresas/{codigo_empresa}/centros-costo/` y `/{codigo_centro}/`; PR #88 (confirmar esquema físico y uso con II/III)                              |
| Cuentas y habilitacion de dimensiones | Implementado local | Cuentas reales y habilitaciones; consulta local por fecha e interfaz para habilitar centros por cuenta | `GET/POST /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/dimensiones/`; adopcion de II pendiente en #26. |
| Presupuestos BOR | Implementado local | Cabecera, plan, anio, version y PEN simulado | #95: `/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/`. |
| Techos y asignaciones | Implementado local | Techo anual, PUT mensual, totales exactos y auditoria | #40: rutas `techos/` y `asignaciones/` del contrato generado; no incluye aprobacion. |
| Monedas                                 | Confirmación parcial | PEN fue comunicado por 03C; faltan las referencias físicas y el contrato de consulta en la base compartida   | Coordinación TT02.2 (#56) con 03C                                                                                                                         |
| Operaciones y ejecución mensual         | Pendiente            | 03C origina operaciones, 02C registra asientos y 01C consulta ejecución neta mensual                         | Pendiente del acuerdo TT02.4 (#58) y del recorrido real III → II → I                                                                                      |

Las rutas implementadas cuentan con contrato OpenAPI generado desde DRF en [documentacion/contratos/openapi.yaml](../contratos/openapi.yaml) y tipos TypeScript en `frontend/src/compartido/api/esquema.d.ts`. Las consultas de cuentas, dimensiones por fecha, cabeceras de presupuesto y operaciones de techos/asignaciones estan publicadas localmente. La conformidad del consumidor II (#26) y las transiciones de #44 siguen pendientes; los endpoints disponibles no acreditan adopcion externa.

### Topología mínima

```mermaid
flowchart LR
    III["03C · Operaciones"] --> II["02C · Motor Contable"]
    II --> I["01C · Plan y Presupuesto"]
    I --> II
```

El recorrido funcional esperado es III → II → I: 03C informa la operación, 02C valida los datos contables y registra el asiento, y 01C consulta cuentas, dimensiones y ejecución. Este diagrama describe la propuesta de integración; no acredita que los tres servicios ya intercambien datos reales.

Una respuesta simulada solo sirve durante el desarrollo. No acredita integración ni aceptación conjunta. Cada acuerdo debe conservar su evidencia, su consumidor identificado y su estado: implementado, confirmado, propuesto o pendiente.

El desarrollo local de cuentas y presupuestos utiliza el modelo aprobado; se conserva como antecedente el modelo fisico propuesto en [TT03.2](../datos/README.md#propuesta-física-inicial-para-tt032): el Excel heredado conserva claves compuestas y nombres de una propuesta anterior, mientras la arquitectura propone UUID técnico, código de cuenta y convenciones del dominio en español. Se mantiene el Excel como antecedente; no se lo presenta como esquema ORM ya aprobado.

La demostración final conserva el recorrido III → II → I: operación en PEN, asiento con cuentas y centro válidos, y comparación mensual de presupuesto con ejecución. Debe probarse con los servicios reales. Una respuesta simulada solo sirve para desarrollo.

## Incremento local de cuentas y dimensiones

Se incorporan el modelo y servicio de alta de cuentas de HU02.1, asumidos por Sandra, y se conectan las reglas de Sharon a cuentas persistidas con FK. Las tablas locales y sus campos estan en [datos](../datos/README.md). El cargador demo guarda ancestros PCGE y cuatro cuentas operativas reales. No cambia el contrato de identidad, empresa, moneda o centros compartidos. La API de cuentas (#21), la consulta de dimensiones para II (#35), la conciliacion fisica consolidada y la adopcion efectiva por II/III siguen pendientes; este incremento no acredita esos acuerdos.

## Consulta implementada de cuentas

HU03.1 publica en OpenAPI listado paginado y detalle por UUID bajo empresa/plan autorizados. Los parametros y campos se explican en [consulta de cuentas](../datos/README.md#consulta-de-cuentas-hu031). Conserva la sesion y las reglas de acceso ya existentes; no modifica el acuerdo de identidad ni acredita adopcion por II/III. La conformidad del consumidor sigue en #26 y las operaciones de escritura en sus historias.
