# Contrato de la API

## Revisar el contrato sin iniciar servicios

Abrir [openapi.yaml](openapi.yaml) en el repositorio para consultar las rutas, métodos y respuestas. El archivo utiliza OpenAPI, un formato de descripción de APIs HTTP. Su contenido actual solo contempla la comprobación de disponibilidad `GET /api/v1/estado/`.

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

## Contrato mínimo propuesto para la tribu

Consultar la [guía mínima de integración](../integracion/minimo-funcional.md) antes de programar los consumidores: fija el prefijo propuesto `/api/comun/v1/`, sesión de servidor, validación de empresa y referencias compartidas de PEN y centros. Es diseño pendiente de implementación y aceptación de II/III; no añade endpoints disponibles al OpenAPI generado actual.

Tania coordina su aplicación con los equipos y genera el contrato desde las operaciones DRF implementadas. No se modifica manualmente `openapi.yaml` para presentar el diseño como API existente. El esquema publicado y los tipos se regeneran con `make contrato` y se verifican con `make contrato-check`.
