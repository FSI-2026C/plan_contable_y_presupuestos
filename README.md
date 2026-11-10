# Plan contable y presupuestos · Grupo 01C

## Equipo

| Integrante                        | Rol                |
| --------------------------------- | ------------------ |
| Schreiber Landeo Diego Hans       | Scrum Master       |
| Aliaga Chaiña Sandra Gabriela     | Product Owner      |
| Ayque Puraca, Tania Luz           | Backend            |
| Ramirez Ccahuana Max Edu          | Frontend           |
| Quispe Bedregal Joaquín Alejandro | QA / Pruebas       |
| Rojas Condori Fabiana Paola       | Arquitectura       |
| Choque Sánchez Alejandra Camila   | DevOps             |
| Condori Catunta Joselin Sharon    | Patrones de diseño |

## Descripción del módulo

El módulo I, **Estructura y planificación contable**, organiza el plan de cuentas por empresa y la formulación de presupuestos. Proporciona referencias contables para que los demás módulos puedan registrar operaciones con cuentas válidas y comparar posteriormente lo presupuestado con la ejecución.

El alcance esencial previsto comprende:

- **Planes y cuentas:** mantener la jerarquía de cuentas, su naturaleza, vigencia e imputabilidad, es decir, si permiten registrar movimientos.
- **Centros de costo:** administrar y consultar los centros utilizados para distribuir los gastos, conforme al acuerdo sobre su maestro compartido.
- **Presupuestos:** distribuir gastos por cuenta, centro y mes; aprobar o anular el presupuesto conservando su historial.
- **Consulta de ejecución:** comparar presupuesto y ejecución a partir de la información publicada por el módulo II.

En la integración prevista, el módulo II consumirá las referencias contables para validar sus asientos; el módulo III participará en el flujo de tesorería y en el catálogo de monedas. La identidad, las empresas y el acceso a ellas requieren un acuerdo común del ERP, el sistema integrado del que forman parte los módulos. Los [acuerdos de integración](documentacion/integracion/README.md) indican las responsabilidades y definiciones pendientes.

La [arquitectura completa](documentacion/arquitectura/Arquitectura_grupo_01C.pdf) desarrolla el alcance, las reglas y el plan de desarrollo. El proyecto utiliza Python con Django REST Framework, React con Vite y TypeScript, PostgreSQL y Tailwind CSS, organizados en un único repositorio.

El [índice de planificación](documentacion/planificacion.md) enlaza documentos breves por entregable: historias de usuario, tareas técnicas, orden de implementación, cobertura y seguimiento en GitHub Projects.

## Contratos y cuentas para la integración

### Consultar los contratos

OpenAPI describe las rutas, parámetros y respuestas de la API HTTP, la interfaz que consumen el frontend y los otros módulos.

| Qué revisar                                                         | Dónde consultarlo                                                                                                                                             |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Esquema disponible en el repositorio                                | [openapi.yaml](documentacion/contratos/openapi.yaml), que se puede leer sin iniciar servicios                                                                 |
| Cómo abrir la documentación interactiva y regenerar tipos           | [Guía de contratos](documentacion/contratos/README.md)                                                                                                        |
| Diseño del contrato de cuentas, todavía pendiente de implementación | [Consultas de cuentas previstas](documentacion/contratos/README.md#consultas-de-cuentas-previstas) y sección «Primer CRUD y contrato HTTP» de la arquitectura |
| Dependencias y acuerdos entre módulos                               | [Integración](documentacion/integracion/README.md)                                                                                                            |

**Estado del contrato:** el esquema local generado contiene únicamente `GET /api/v1/estado/`. Los tipos TypeScript también están generados; su revisión, versionado y verificación en CI forman parte del cierre de la base técnica. Todavía no se publican operaciones de cuentas, centros o presupuestos.

Después de completar la instalación y arrancar Django en desarrollo, la documentación interactiva estará en `http://localhost:8000/api/documentacion/`, con `DJANGO_DEBUG=true` y una sesión de administrador. La [guía de contratos](documentacion/contratos/README.md#abrir-la-documentación-interactiva) detalla el acceso. No hay una API pública desplegada anunciada en este repositorio.

### Consultar las cuentas y sus identificadores

El diseño distingue el identificador técnico `id_cuenta`, de tipo UUID (identificador único universal), del código contable visible `codigo_cuenta`. Este último es un texto numérico de hasta 24 dígitos, único por empresa y plan. `codigo_pcge` identifica la referencia del Plan Contable General Empresarial (PCGE) utilizada como base.

| Material                                                               | Qué permite revisar                                                                             |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [Grupos de cuentas](documentacion/datos/grupos_cuentas.csv)            | Las agrupadoras 12, 60 y 61, y la rama 90 como configuración empresarial del elemento 9         |
| [Catálogo inicial PCGE](documentacion/datos/catalogo_inicial_pcge.csv) | Las 23 ramas seleccionadas y las bases 6211, 6352 y 6361 del presupuesto esencial               |
| [Diccionario de datos](documentacion/datos/grupo_01C.xlsx)             | Las entidades, atributos y relaciones de la propuesta lógica; descargar el Excel para revisarlo |
| [Guía de datos](documentacion/datos/README.md)                         | Cómo interpretar los archivos y qué falta alinear antes de crear modelos                        |

Los CSV se pueden consultar directamente en GitHub. Son material de diseño: las cuentas empresariales todavía no están cargadas en una base de datos. El diccionario lógico requiere alinear sus claves y nombres con la arquitectura antes del primer CRUD, que incluirá creación, consulta, modificación y baja lógica de cuentas.

## Estado inicial

La base prepara una página que consulta `GET /api/v1/estado/` para comprobar la conexión del backend con PostgreSQL. Todavía no incluye el CRUD contable, autenticación común del ERP ni integración real con los módulos II y III.

Los lockfiles, el esquema OpenAPI y los tipos generados están versionados. Backend y frontend pasaron la [verificación de CI](https://github.com/FSI-2026C/plan_contable_y_presupuestos/actions/runs/42893325997), incluidas las pruebas del backend sobre PostgreSQL.

Queda comprobar el arranque completo de los contenedores y la instalación reproducible en los equipos de desarrollo. La validación local de PostgreSQL requiere un entorno que permita sus conexiones.

El detalle de lo que sí se comprobó está en [avances y verificaciones](documentacion/avances.md).

## Qué leer según tu duda

Para organizar el desarrollo completo, empieza por el [índice de planificación](documentacion/planificacion.md) y abre el documento del tema o entregable que necesites.

| Si necesitas saber…                                         | Consulta                                                                                                  |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Cómo instalar el proyecto y trabajar con recarga automática | [Desarrollo local](#desarrollo-local)                                                                     |
| Cómo ejecutar backend, frontend y base de datos juntos      | [Contenedores](#ejecutar-los-tres-servicios-en-contenedores)                                              |
| Cómo nombrar una rama                                       | [Nombres de ramas](CONTRIBUTING.md#nombres-de-ramas)                                                      |
| Cómo escribir un commit                                     | [Mensajes de commit](CONTRIBUTING.md#mensajes-de-commit)                                                  |
| Cómo preparar un cambio y solicitar revisión                | [Flujo de trabajo](CONTRIBUTING.md#flujo-de-trabajo)                                                      |
| Cómo dar formato al código y qué comprobar antes de un PR   | [Convenciones de código](CONTRIBUTING.md#formato-y-nombres) y [comandos de calidad](#comandos-de-calidad) |
| Qué incluye el módulo y cómo se organiza                    | [Arquitectura y alcance](documentacion/arquitectura/README.md)                                            |
| Qué significan las tablas, campos y cuentas iniciales       | [Diccionario y catálogo](documentacion/datos/README.md)                                                   |
| Cómo actualizar la API y los tipos del frontend             | [Contrato OpenAPI](documentacion/contratos/README.md)                                                     |
| Qué se comparte con otros módulos y qué acuerdos faltan     | [Integración](documentacion/integracion/README.md)                                                        |
| Por qué se eligió una solución técnica                      | [Decisiones técnicas](documentacion/decisiones.md)                                                        |
| Cómo demostrar un aporte individual según el rol            | [Evidencias de avance](documentacion/evidencias.md)                                                       |
| Qué está preparado, probado o pendiente                     | [Avances y verificaciones](documentacion/avances.md)                                                      |

Si es tu primera vez, sigue la instalación de este README y lee `CONTRIBUTING.md` antes de modificar archivos. Después consulta la arquitectura y la documentación relacionada con el cambio que vas a realizar.

## Desarrollo local

Requisitos: Python 3.12, uv 0.13.1, Node.js 26, npm, Make, Docker con Compose y prek para los hooks.

1. Copiar `.env.example` a `.env`. Generar una clave local con `python -c 'import secrets; print(secrets.token_urlsafe(50))'` y colocarla en `DJANGO_SECRET_KEY`. Elegir también una contraseña local para PostgreSQL. No subir `.env`.
2. Ejecutar `make instalar`. Instala dependencias y regenera el contrato y los tipos. Versionar ambos lockfiles y los archivos regenerados.
3. Ejecutar `make hooks` para instalar el hook en este repositorio.
4. Ejecutar `make db` y `make migrar`.
5. Abrir dos terminales: `make backend` en una y `make frontend` en otra.
6. Abrir `http://localhost:5173`. Vite reenvía `/api/` a Django en el puerto 8000; el navegador utiliza el mismo origen.

Django no aplica migraciones por detectar cambios en `models.py`. El flujo es modificar modelos, ejecutar `uv run python manage.py makemigrations`, revisar y versionar los archivos, y aplicar `migrate`. El arranque todavía no contiene modelos contables ni migraciones propias; se aplican las de Django.

## Ejecutar los tres servicios en contenedores

```sh
make docker-up
make docker-migrar
```

Abrir `http://localhost:8080`. Hay una imagen propia del backend, una del frontend y la imagen oficial de PostgreSQL. Compose las coordina; no hay una cuarta imagen para ejecutar el conjunto.

Nginx sirve el frontend compilado y reenvía `/api/`, `/admin/` y `/static/` a Gunicorn/Django por la red interna. Solamente la web y la base de datos local se publican en la interfaz de loopback. PostgreSQL conserva datos en un volumen. `make docker-down` detiene los servicios sin borrar ese volumen.

Los Dockerfiles admiten el primer arranque sin lockfiles; cuando estos existen usan `uv sync --locked` y `npm ci`. La primera ejecución necesita conexión para descargar imágenes y dependencias. Las migraciones son un paso explícito, separado del arranque del servidor.

Para trabajar con recarga automática se usa el flujo de desarrollo anterior; los contenedores sirven una compilación y no montan el código del anfitrión.

## Comandos de calidad

| Comando                | Propósito                                                    |
| ---------------------- | ------------------------------------------------------------ |
| `make formato`         | Aplicar Ruff y Prettier                                      |
| `make formato-check`   | Comprobar formato sin modificar archivos                     |
| `make lint`            | Revisar Python y TypeScript/React                            |
| `make tipos`           | Comprobar tipos TypeScript                                   |
| `make pruebas`         | Pruebas Django con PostgreSQL y frontend con Vitest          |
| `make build`           | Compilar el frontend                                         |
| `make contrato`        | Exportar OpenAPI desde DRF y regenerar los tipos             |
| `make contrato-check`  | Regenerar y detectar cambios respecto al contrato versionado |
| `make check`           | Ejecutar verificaciones, contrato, pruebas y build           |
| `prek run --all-files` | Ejecutar los hooks                                           |

El usuario de PostgreSQL para las pruebas Django necesita permiso para crear una base temporal. El usuario inicial de la imagen oficial lo tiene; en un servidor compartido debe utilizarse una cuenta de pruebas separada.

Con `DJANGO_DEBUG=true`, un administrador autenticado puede abrir `/api/documentacion/` y `/api/esquema/`. Crear su usuario con `cd backend && uv run python manage.py createsuperuser`. Estos endpoints no se publican con DEBUG desactivado. La única ruta pública propia es la comprobación de estado. La autenticación por sesión de Django es provisional; el contrato de identidad y acceso por empresa se acordará con el ERP antes del primer CRUD protegido.

## Integración continua

GitHub Actions prepara PostgreSQL y verifica el backend. Exporta OpenAPI como artefacto; el job del frontend consume ese contrato, genera tipos y ejecuta formato, lint, tipos, pruebas y build. Ambos jobs conservan los lockfiles generados como artefactos del arranque.

Tras la primera resolución se deben incorporar los lockfiles y el contrato generado. A partir de entonces CI usa los locks y `contrato-check` detecta diferencias. No se han activado reglas de protección ni se ha verificado una ejecución remota de Actions desde esta sesión.

## Antes de publicar en internet

Esta configuración permite ejecutar una compilación local con Gunicorn y Nginx. El despliegue público exige dominio y HTTPS, secretos del servidor, hosts y orígenes CSRF correctos, copias de seguridad probadas y retirar la publicación del puerto de PostgreSQL. Se mantienen cookies seguras fuera del modo de desarrollo; el administrador requiere HTTPS en ese entorno. No se confía todavía en cabeceras de un proxy TLS externo.

## Mantener la documentación

Cada tema tiene un documento principal, indicado en la guía del inicio. Si un cambio modifica una API, una regla de negocio o un comando, actualiza su documento en el mismo PR y enlázalo desde el README cuando corresponda.

Escribe instrucciones en pasos, explica las siglas la primera vez que aparezcan y acompaña las convenciones con ejemplos. Distingue siempre una propuesta, una configuración preparada y una comprobación ejecutada. Si una duda recurrente no tiene respuesta, añade la explicación al documento del tema y una entrada a la guía.

Repositorio: [FSI-2026C/plan_contable_y_presupuestos](https://github.com/FSI-2026C/plan_contable_y_presupuestos). Seguimiento: [GitHub Projects](https://github.com/orgs/FSI-2026C/projects/2).
