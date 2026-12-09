# Integración entre módulos

Los acuerdos descritos en la arquitectura son propuestas de integración hasta su confirmación conjunta. La definición de este complemento se limita a los módulos I (01C), II (02C) y III (03C) de la tribu contable, que utilizarán una base PostgreSQL compartida.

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

El backend común permite iniciar sesión, administrar estas estructuras y consultar el acceso a la empresa que el usuario selecciona en el portal. Cada backend de módulo debe validar la sesión con el componente común y filtrar los datos de la empresa autorizada. La redirección del portal no sustituye esa validación. La validación de este recorrido con los backends de II/III y el frontend del portal sigue pendiente.

**Asignación aprobada por Sandra el 13/11/2026:** Tania implementa el backend del portal (HU01.1) y la API de centros de costo de 01C (HU05.1); Max implementa el frontend del portal (HU01.2) y la pantalla de centros (HU05.2). El portal enlaza este mantenimiento, sin duplicarlo. Se mantiene el alcance compartido exclusivamente entre 01C, 02C y 03C. La asignación no acredita implementación. Tania coordina el contrato con Max, Fabiana y II/III y publica OpenAPI; Max mantiene sus PR en Draft hasta integrar la API real. El flujo acordado es `rama de trabajo → develop → main`.

**Actualización del 24/11/2026:** Sandra reasigna HU05.1 (persistencia y API de centros) a Joselin Sharon. Tania mantiene el backend del portal y la coordinación/revisión del contrato de centros con Max, Fabiana y II/III. Sharon genera OpenAPI desde sus serializers/vistas y verifica contrato y tipos con el flujo existente. Max integra la API de Sharon en HU05.2; no se duplican maestros ni se amplía el alcance funcional.

Se conservan los tipos y reglas del maestro de 01C. No se modifican las tablas funcionales de los tres módulos. La integración en la base del compañero sigue pendiente. Sandra encarga a 01C el mantenimiento de centros. Según lo comunicado por Sandra, 03C confirmó el uso de PEN; falta concretar las referencias y el consumo de estos datos en la base compartida, sin crear catálogos paralelos.

## Estado de integración

El contrato local del portal incluye altas, edición e inactivación de empresas, usuarios y asignaciones con sesión ADM y CSRF en escrituras. Los modelos administrativos apuntan a las tablas del SQL de referencia y sus migraciones no crean ni modifican esas tablas. El integrador debe ratificar los nombres físicos y la autoridad de escritura antes de conectar el mantenimiento a la base compartida. El alcance de II/III continúa siendo la consulta de acceso.

### Estado de los acuerdos y rutas

| Elemento | Estado actual | Alcance o acuerdo | Evidencia |
| --- | --- | --- | --- |
| Estado del servicio | Implementado | Comprobar disponibilidad del backend y PostgreSQL | `GET /api/v1/estado/` |
| Sesión y CSRF del portal común | Implementado | Inicio, consulta y cierre de sesión mediante cookie de servidor y protección CSRF | `GET /api/comun/v1/csrf/`, `POST/GET/DELETE /api/comun/v1/sesion/`; PR #82 |
| Acceso por empresa | Implementado | Consultar usuario y empresas autorizadas mediante la sesión y `X-Empresa-ID` | `GET /api/comun/v1/acceso/`; PR #82 |
| Cuentas y planes contables | Propuesta pendiente | 01C mantiene las cuentas; 02C consulta identidad, estado, vigencia e imputabilidad | [TT02.3](tt02-3-cuentas-dimensiones.md) |
| Centros de costo | Coordinación pendiente | 01C mantiene el catálogo; 02C y 03C deben confirmar su uso por empresa | HU05 y TT02.2 |
| Monedas | Confirmación parcial | PEN fue comunicado por 03C; falta confirmar las referencias físicas y el contrato de consulta | Coordinación con 03C |
| Operaciones y ejecución | No implementada | 03C origina operaciones, 02C registra asientos y 01C consulta ejecución mensual | Pendiente del recorrido III → II → I |

Las rutas `/api/comun/v1/csrf/`, `/api/comun/v1/sesion/`, `/api/comun/v1/acceso/` y `/api/v1/estado/` tienen implementación y contrato OpenAPI en el PR #82. Las rutas comunes permiten iniciar sesión, consultarla y cerrarla, preparar el token CSRF y validar una empresa autorizada. No sustituyen el contrato futuro de cuentas, presupuestos o asientos.

### Topología mínima

```mermaid
flowchart LR
    III["03C · Operaciones"] --> II["02C · Motor Contable"]
    II --> I["01C · Plan y Presupuesto"]
    I --> II
    I["01C · Plan y Presupuesto"] -->|"Consulta de ejecución"| II
```

El recorrido funcional esperado es III → II → I: 03C informa la operación, 02C valida los datos contables y registra el asiento, y 01C consulta cuentas, dimensiones y ejecución. Este diagrama describe la propuesta de integración; no acredita que los tres servicios ya intercambien datos reales.

Una respuesta simulada solo sirve durante el desarrollo. No acredita integración ni aceptación conjunta. Cada acuerdo debe conservar su evidencia, su consumidor identificado y su estado: implementado, confirmado, propuesto o pendiente.

| Elemento                      | Alcance de 01C                                                                | Coordinación pendiente                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Empresas                      | Conservar `F1M_EMPRESA` y referenciar su clave `EmpCod`                       | Integrar estructura y adaptar las referencias de los diccionarios                                                |
| Usuarios y acceso por empresa | Añadir `F1M_USUARIO` y `F1M_USUARIO_EMPRESA` según el complemento             | Integrar autenticación, credenciales y permisos de acciones por módulo                                           |
| Cuentas y planes contables    | Definir y mantener cuentas, naturaleza, imputabilidad y pertenencia al plan   | Contrato de consulta/validación con II; acordar cómo se bloquean cambios de cuentas utilizadas                   |
| Centros de costo              | 01C implementa API y pantalla; II y III consumen el mismo maestro por empresa | Concretar referencias y contrato con II/III; no duplicar el mantenimiento                                        |
| Monedas                       | PEN confirmado por III, según lo comunicado por Sandra                        | Referenciar el mismo registro PEN del catálogo de III en la base compartida                                      |
| Operaciones y ejecución       | Consultar ejecución mensual de cuentas/centros                                | II registra asientos y publica netos; III origina el evento de tesorería; acordar identificadores e idempotencia |

Los contratos de cuentas, centros y presupuestos del documento de arquitectura todavía no son endpoints disponibles en este arranque. El código incluye la comprobación de estado, el [portal común](minimo-funcional.md#rutas-del-componente-común) y la consulta de planes locales de 01C.

El primer CRUD exige alinear previamente el diccionario físico: el Excel heredado conserva claves compuestas y nombres de una propuesta anterior, mientras la arquitectura propone UUID técnico, código de cuenta y convenciones del dominio en español. Se mantiene el Excel como antecedente; no se lo presenta como esquema ORM ya aprobado.

La demostración final conserva el recorrido III → II → I: operación en PEN, asiento con cuentas y centro válidos, y comparación mensual de presupuesto con ejecución. Debe probarse con los servicios reales. Una respuesta simulada solo sirve para desarrollo.
