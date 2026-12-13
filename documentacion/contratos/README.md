# Contrato de la API

## Revisar el contrato sin iniciar servicios

Abrir [openapi.yaml](openapi.yaml) en el repositorio para consultar las rutas, métodos y respuestas. El archivo utiliza OpenAPI, un formato de descripción de APIs HTTP. Incluye la comprobación de disponibilidad, el portal común y la consulta de planes vigentes de 01C.

Las cuentas, centros y presupuestos aún son parte del diseño. Sus operaciones no deben interpretarse como servicios disponibles por aparecer en la arquitectura.

## Abrir la documentación interactiva

Después de seguir la [instalación del proyecto](../../README.md#desarrollo-local):

1. Mantener `DJANGO_DEBUG=true` en el `.env` local y aplicar `make migrar` con PostgreSQL disponible.
2. Crear un administrador desde `backend/` con `uv run python manage.py createsuperuser`, si todavía no se dispone de uno.
3. Arrancar Django con `make backend` desde la raíz del repositorio.
4. Iniciar sesión en `http://localhost:8000/admin/` con ese usuario.
5. Abrir `http://localhost:8000/api/documentacion/` para consultar Swagger UI y probar la ruta de estado. El esquema se consulta en `http://localhost:8000/api/esquema/`.

Swagger UI muestra las operaciones descritas por OpenAPI. Esta vista requiere una sesión de administrador y solo está habilitada en desarrollo. Los contenedores del proyecto desactivan DEBUG; para seguir estos pasos se utiliza el arranque de desarrollo.

## Consultas de cuentas previstas

El diseño propone las siguientes consultas dentro del contexto autorizado de empresa y plan:

```text
GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/
GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/
```

La primera permite listar cuentas con búsqueda y filtros; la segunda consulta una cuenta concreta por su identificador técnico. La integración debe distinguir ese identificador del código contable visible y considerar naturaleza, estado, vigencia e imputabilidad.

El detalle de campos, escrituras, baja lógica y errores está en la sección «Primer CRUD y contrato HTTP» de la [arquitectura](../arquitectura/Arquitectura_grupo_01C.pdf). Estas rutas todavía no están implementadas ni incluidas en el esquema del arranque. La autenticación común y el acceso por empresa requieren los [acuerdos de integración](../integracion/README.md).

## Regenerar el esquema y los tipos

La fuente de trabajo será el código DRF: serializers, vistas y anotaciones drf-spectacular. El flujo normal es `make contrato`, que exporta OpenAPI 3.0.3 validado y genera los tipos de `frontend/src/compartido/api/esquema.d.ts` mediante openapi-typescript. React utiliza openapi-fetch.

El esquema local y los tipos ya han sido generados. Corresponde revisar sus diferencias y versionarlos junto con los lockfiles, y registrar la comprobación del contrato. La existencia de esos archivos no demuestra por sí sola que CI o las pruebas de aplicación hayan pasado. Los tipos generados no se editan a mano.

`make contrato-check` regenera y comprueba que el esquema y los tipos coincidan con Git. Tras incorporar los archivos generados, CI compara las siguientes regeneraciones con el contrato versionado y conserva artefactos para su revisión.

Contrato actual: `GET /api/v1/estado/`, público y sin datos de negocio. Responde 200 con `estado=disponible` cuando PostgreSQL responde, o 503 con `estado=no_disponible` ante un fallo de conexión. No devuelve detalles internos.

Los contratos de cuentas, centros y presupuestos son parte del diseño, pero todavía no se han implementado. No se genera un cliente paralelo con interfaces manuales para cada nueva entidad.

## Coordinación de portal y centros

Tania coordina con Max, Fabiana y II/III el contrato de sesión, empresas, usuarios, asignaciones y centros: rutas, campos, respuestas, contexto autorizado y errores. La publicación implementada se obtiene desde DRF con `make contrato`, incluyendo OpenAPI y los tipos generados; se verifica con `make contrato-check`.

Max puede preparar pantallas en paralelo. Sus PR de HU01.2 y HU05.2 permanecen en Draft mientras no estén disponibles el contrato y las API de Tania. Solo solicita revisión tras integrar y comprobar el backend real. Los PR de trabajo se dirigen a `develop`; después se publica el incremento mediante un PR de `develop` a `main`. La documentación de una propuesta no acredita un endpoint disponible.

### Conectar la administración del portal

La sesión y el selector de empresas del [PR de frontend #83](https://github.com/FSI-2026C/plan_contable_y_presupuestos/pull/83) ya usan las rutas del portal. Para conectar su administración, usar los tipos generados de `/api/comun/v1/empresas/`, `/usuarios/` y `/asignaciones/` bajo ese mismo prefijo.

- El estado se envía como `estado_registro` (`A` o `I`). El alta de empresa exige `ruc` y `empresa_prueba` (`S` o `N`), además del código y la razón social.
- El alta de usuario exige `nombre_completo` y `contrasena`, además del código y el nombre de usuario. `contrasena` se envía solo al crear o cambiar la contraseña. Las respuestas la omiten.
- Las asignaciones se identifican por `codigo_usuario` y `codigo_empresa`. Para revocar o reactivar el acceso, usar PATCH sobre ese par.
- El selector de trabajo conserva la lista de empresas asignadas que devuelve la sesión. Para restaurar un plan seleccionado, consultar su UUID dentro de la empresa activa mediante la ruta de detalle de 01C.

## Contrato mínimo propuesto para la tribu

Consultar la [guía mínima de integración](../integracion/minimo-funcional.md) antes de programar los consumidores: fija el prefijo propuesto `/api/comun/v1/`, sesión de servidor, validación de empresa y referencias compartidas de PEN y centros. Las rutas del portal están publicadas en OpenAPI. Falta confirmar la adopción por II/III y validar el mapeo y la autoridad de escritura sobre los maestros de la base compartida.

## Planes contables de 01C

PostgreSQL permite como máximo un plan con `estado_registro=A` por empresa. La restricción conserva los planes inactivos y permite activar otro cuando el anterior pasa a `I`. La prueba `test_un_plan_activo_por_empresa_conserva_los_historicos` verifica altas, reactivación y aislamiento entre empresas.

La migración de Django agrega la restricción a la tabla local de 01C. Si ya existen varios planes activos para una misma empresa, PostgreSQL rechaza la migración y el responsable puede revisar esos registros antes de reintentar. El cambio equivalente en el esquema compartido `f1` queda por coordinar con el integrador.

```text
GET /api/v1/empresas/{codigo_empresa}/planes/
GET /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/
```

Ambas rutas requieren sesión del portal, una asignación activa a la empresa y que `X-Empresa-ID` coincida con la ruta cuando se envía. El listado filtra registros activos y vigentes. El detalle devuelve 404 si el UUID no corresponde a un plan disponible de la empresa autorizada.

En una base de pruebas con una empresa activa identificada como de prueba, aplicar `make migrar` y preparar el plan inicial desde `backend/` con `uv run python manage.py preparar_plan_demo CODIGO_EMPRESA`. El comando utiliza el código estable `GENERAL` y el tipo `01` para PCGE. Su ejecución repetida conserva el mismo registro. El maestro de empresa sigue bajo la autoridad del integrador.

## Cabecera de presupuestos de 01C (HU07.1)

```text
GET  /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/
POST /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/
GET  /api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/
```

- Requieren sesión activa del portal, asignación vigente a `codigo_empresa` y coherencia con `X-Empresa-ID` cuando se envía. Las escrituras (`POST`) exigen `X-CSRFToken` y permiten acceso a usuarios `ADM` y `USR` asignados a la empresa.
- `POST` crea siempre la cabecera en estado `BOR` sobre un plan activo y vigente de la empresa; rechaza campos no permitidos (incluido `estado_presupuesto`), claves duplicadas (`409 REGISTRO_DUPLICADO` por código o año/versión) y monedas distintas de `PEN`.
- PostgreSQL aplica `UNIQUE (id_plan, codigo_presupuesto)`, `UNIQUE (id_plan, anio, version)` y el índice único parcial `presupuesto_aprobado_unico_por_plan_anio` (`estado_presupuesto = 'APR'`).
- **Límite de moneda en desarrollo:** la validación de `PEN` activo usa un adaptador simulado en `apps.estructura_contable.monedas` sin crear una tabla paralela de monedas. Cuando el integrador confirme la tabla compartida de módulo III (`GZZ_MONEDA` / `F3Z_MONEDA`), se conecta ese adaptador a la consulta real. Ante indisponibilidad de la consulta, el endpoint responde `503 MONEDA_NO_DISPONIBLE`.
