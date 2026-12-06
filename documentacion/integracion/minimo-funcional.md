# Integración mínima de la tribu contable

Alcance: módulos I (01C), II (02C) y III (03C). Definición preparada por Sandra el 13/11/2026 para coordinar TT02.1 y TT02.2. La propuesta utiliza la base PostgreSQL que ya integra los tres diccionarios.

**Estado:** el código de 01C incluye preparación de CSRF, sesión de navegador y validación de empresa. El mantenimiento de maestros para ADM está implementado contra el esquema SQL de referencia. La autoridad de escritura y el mapeo en la base compartida requieren confirmación. 03C confirmó PEN, según lo comunicado por Sandra. Falta la aceptación de II/III para el acceso y los centros y verificar el mapeo en el entorno compartido.

## Qué se necesita para la primera integración

| Elemento            | Definición mínima                                                                                                       | Responsable                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Empresas y usuarios | Un solo maestro de cada uno y una relación usuario–empresa en la base compartida.                                       | 01C; el integrador incorpora la estructura.                       |
| Acceso              | Login común y sesión de servidor mediante cookie. Los módulos validan la sesión y la empresa solicitada con 01C.        | Tania coordina el contrato; cada backend integra su comprobación. |
| Roles               | ADM administra empresas, usuarios y asignaciones. ADM y USR utilizan las funciones contables de sus empresas asignadas. | 01C.                                                              |
| Moneda              | PEN; usar el registro del catálogo de III, sin otra tabla de monedas de 01C.                                            | 03C mantiene; 01C/02C referencian.                                |
| Centros             | Un maestro por empresa mantenido en 01C; códigos iniciales ADM, VEN y LOG para la demostración.                         | Tania: API; Max: interfaz; II/III: consumo.                       |
| Interfaz de entrada | Iniciar sesión, seleccionar empresa y abrir I, II o III. La pantalla de centros se enlaza al mantenimiento de 01C.      | Max.                                                              |

Para este recorrido no se añaden roles por módulo, conversión monetaria, auxiliares, renovación de tokens ni servicios separados para cada catálogo. Se mantienen las reglas contables que necesite cada operación.

## Empresas y usuarios: una sola identidad

Se reutiliza [el complemento existente](empresa/Acuerdo_modelo_comun_empresa.pdf) y su [SQL de referencia](empresa/empresa_usuarios.sql): `fin_comun.empresa`, `fin_comun.usuario` y `fin_comun.usuario_empresa`. Si el integrador ya creó el maestro de empresa, debe mapear y reutilizar esa tabla; no ejecutar el SQL para crear otra copia.

- `EmpCod` / `codigo_empresa`: texto de hasta 64 caracteres, estable y compartido. No se obliga a convertir los códigos existentes a UUID.
- `UsuCod` / `codigo_usuario`: una identidad del usuario para los tres módulos.
- `UsuRol` / `rol_usuario`: `ADM` o `USR`; valor inicial `USR`.
- Acceso contable: usuario, empresa y asignación activos. ADM también necesita asignación para operar contablemente en una empresa, aunque pueda administrar el maestro y las asignaciones.
- Las contraseñas se verifican en el componente común. Solo este mantiene el hash; las respuestas de la API no lo incluyen.

La base de la demostración debe utilizar una misma empresa existente, registrada como prueba cuando corresponda. `EMP-DEMO` y `USR-DEMO` en los ejemplos son identificadores ilustrativos, no semillas ejecutadas ni una empresa o usuario ya disponibles.

## Sesión común y navegación

Para la demostración se sirve el portal y los tres frontends bajo **un mismo origen**, por ejemplo una dirección común con rutas `/`, `/modulo-i/`, `/modulo-ii/` y `/modulo-iii/`. El integrador configura esas rutas en el proxy; no son direcciones desplegadas. Cada módulo puede conservar su backend y su tecnología.

1. El portal obtiene la cookie CSRF e inicia sesión con el backend común de 01C.
2. El backend crea una sesión de servidor. La cookie `sessionid` contiene un identificador opaco, es HttpOnly, usa Path `/` y SameSite `Lax`; es Secure cuando se despliega con HTTPS. En desarrollo HTTP local ese atributo se adapta al entorno.
3. La sesión tiene una duración máxima fija de ocho horas, sin refresh tokens. El cierre de sesión la invalida; una sesión ausente o vencida exige volver a entrar.
4. El portal consulta la identidad y las empresas asignadas. El usuario elige una empresa y abre el módulo correspondiente.
5. El enlace puede llevar `codigo_empresa=EMP-DEMO`; nunca lleva contraseña, cookie de sesión ni un rol que el servidor deba confiar. Cada petición de negocio lleva la empresa en su ruta o en `X-Empresa-ID`. Si ambos se usan, deben coincidir.
6. Cada backend consulta al componente común para comprobar la sesión y la empresa solicitada. Obtiene de esa respuesta el usuario y el rol; no los acepta desde campos enviados por el navegador. Después filtra sus propios datos por empresa y aplica las reglas de su operación.
7. Las operaciones de escritura incorporan protección CSRF en el componente común y en los backends consumidores. El frontend envía `X-CSRFToken`; cada backend aplica el mecanismo acordado con Tania. Un enlace del portal no reemplaza esa validación.

Los módulos II/III no necesitan copiar contraseñas, compartir la clave secreta de Django ni interpretar el formato interno de su sesión. Les corresponde integrar la comprobación de acceso y el contexto en sus API. La tabla técnica de sesiones se resuelve con el framework del componente común; no añade otro maestro funcional al diccionario.

### Rutas del componente común

Prefijo del portal: `/api/comun/v1/`. Las rutas de la tabla están disponibles en el código de 01C.

| Método y ruta                                                                                                   | Entrada o uso                                                               | Resultado mínimo                                                                                             |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `GET /api/comun/v1/csrf/`                                                                                       | Preparar formularios de acceso.                                             | 204 y cookie CSRF.                                                                                           |
| `POST /api/comun/v1/sesion/`                                                                                    | `nombre_usuario` y `contrasena` en el cuerpo, con CSRF.                     | 204 y cookie de sesión; 401 si las credenciales no son válidas.                                              |
| `GET /api/comun/v1/sesion/`                                                                                     | Sesión del navegador.                                                       | 200 con usuario y lista de empresas asignadas activas.                                                       |
| `DELETE /api/comun/v1/sesion/`                                                                                  | Cierre de sesión con CSRF.                                                  | 204; invalida la sesión.                                                                                     |
| `GET /api/comun/v1/acceso/?codigo_empresa=...`                                                                  | El backend consumidor reenvía la cookie de sesión para validar esa empresa. | 200 con identidad, rol y empresa autorizada; 401 sin sesión válida; 403 sin acceso.                          |
| `GET, POST /api/comun/v1/empresas/` y `PATCH /api/comun/v1/empresas/{codigo_empresa}/`                          | Administración de empresas; solo ADM.                                       | Listar, crear, editar e inactivar; sin borrado físico.                                                       |
| `GET, POST /api/comun/v1/usuarios/` y `PATCH /api/comun/v1/usuarios/{codigo_usuario}/`                          | Administración de usuarios, rol y estado; solo ADM.                         | Listar, crear, editar e inactivar. El servidor genera el hash de una contraseña recibida para alta o cambio. |
| `GET, POST /api/comun/v1/asignaciones/` y `PATCH /api/comun/v1/asignaciones/{codigo_usuario}/{codigo_empresa}/` | Administrar el acceso; solo ADM.                                            | Asignar o revocar sin duplicar el par usuario–empresa.                                                       |

La lista administrativa de empresas puede incluir todas las empresas; el selector de trabajo usa únicamente las asignadas que devuelve `GET /sesion/`. El mantenimiento requiere sesión ADM y `X-CSRFToken` en escrituras. Las claves de empresa, usuario y asignación son inmutables. Para inactivar o reactivar una asignación existente se modifica `estado_registro` con PATCH. Los backends de II/III solo consumen la validación de acceso para su integración; no duplican el mantenimiento administrativo.

El inicio y el cierre de sesión reciben `X-CSRFToken` con el valor de `csrftoken` vigente. El inicio rota ambas cookies. `GET /sesion/` devuelve `usuario` y una lista `empresas` con `codigo_empresa` y `razon_social`. El backend consulta y mantiene `fin_comun.usuario`, `fin_comun.usuario_empresa` y `fin_comun.empresa` según el SQL de referencia, verifica hashes compatibles con Django y usa la tabla técnica de sesiones del framework. Las migraciones habituales de Django preparan la tabla de sesiones. El integrador conserva la autoridad sobre las tablas compartidas.

Ejemplo ilustrativo de respuesta de validación de acceso:

```json
{
  "usuario": {
    "codigo_usuario": "USR-DEMO",
    "nombre_usuario": "usuario_demo",
    "rol_usuario": "USR"
  },
  "codigo_empresa": "EMP-DEMO"
}
```

Para los endpoints nuevos se propone un error de negocio común:

```json
{
  "error": {
    "codigo": "EMPRESA_NO_AUTORIZADA",
    "mensaje": "No tiene acceso a la empresa solicitada.",
    "campos": {}
  }
}
```

Una empresa contradictoria o un cuerpo inválido devuelve 400. Una sesión ausente o vencida devuelve 401, el acceso denegado devuelve 403, un recurso no encontrado devuelve 404 y un registro duplicado devuelve 409. Si la validación común no está disponible, el consumidor devuelve 503 y no ejecuta la operación como si estuviera autorizada. El endpoint de estado existente conserva su contrato propio.

### Ejemplo para revisar el acceso entre módulos

El portal lista las empresas del maestro común que estén activas y tengan una asignación activa para el usuario de la sesión. El integrador debe confirmar dónde consultar ese maestro y las asignaciones en el entorno compartido. `codigo_empresa` identifica la empresa solicitada. La autorización se calcula con la sesión y las asignaciones.

Para revisar el contrato, supongamos que `USR-DEMO` tiene acceso únicamente a `EMP-DEMO` y que usuario, empresa y asignación están activos. Al recibir una petición contable, II o III consulta `GET /api/comun/v1/acceso/?codigo_empresa=EMP-DEMO` con la sesión del usuario. Aplica los siguientes resultados antes de ejecutar su operación:

| Situación | Resultado esperado |
| --------- | ------------------ |
| Sesión válida para `USR-DEMO` y empresa `EMP-DEMO` asignada | `200`. El consumidor filtra sus datos por `EMP-DEMO` y aplica los permisos de su operación. |
| Sesión válida para `USR-DEMO` y otra empresa sin asignación activa | `403`. El consumidor rechaza la operación. |
| Sesión ausente o vencida | `401`. El usuario vuelve a iniciar sesión. |
| Servicio común sin respuesta | `503` en el consumidor. La operación queda sin ejecutar. |

Los identificadores del ejemplo son ficticios. Estos resultados describen el contrato que se propone revisar con II y III antes de probar la integración real.

## Moneda: reutilizar PEN de 03C

La referencia lógica es `F3Z_MONEDA.MonCod`, tipo A(3), con valor `PEN`. El catálogo de III contiene su nombre, símbolo y estado: `MonNom`, `MonSim` y `MonEst`. Para la demostración, PEN debe estar activo.

El integrador identifica la tabla física que ya creó para ese catálogo y proporciona su nombre a Tania y a 02C. En una base compartida pueden leer ese registro y establecer la referencia correspondiente: no hace falta otro servicio HTTP solo para consultar PEN. 01C no crea otra tabla de monedas, ni una FK a una tabla inventada en paralelo.

La moneda del presupuesto y de la operación de demostración es PEN. Si se recibe otra moneda, ese recorrido la rechaza como fuera del alcance; no convierte importes silenciosamente.

## Centros de costo: mantenerlos una vez en 01C

Se conserva `F1M_CENTRO_COSTO`: clave `(EmpCod, CcoCod)`, nombre `CcoNom`, padre opcional `CcoPadCod` y estado `CcoEstReg`. Los códigos son texto de hasta 24 caracteres y son únicos dentro de su empresa. La tabla física se reutiliza del esquema consolidado; sus alias se acuerdan en español.

Catálogo inicial definido por Sandra para la empresa de demostración:

| CcoCod | CcoNom         | CcoPadCod | CcoEstReg |
| ------ | -------------- | --------- | --------- |
| ADM    | Administración | NULL      | A         |
| VEN    | Ventas         | NULL      | A         |
| LOG    | Logística      | NULL      | A         |

Son áreas académicas de demostración, configurables; no se atribuyen a una empresa real. Se cargan para la empresa existente y repetir la preparación no debe duplicarlas. El recorrido contable mínimo utiliza ADM; no exige movimientos para las otras dos áreas.

El centro ADM significa Administración; el rol ADM significa Administrador. Son valores de campos distintos y no condicionan uno al otro: un USR autorizado puede trabajar con el centro ADM.

- **01C:** lista, crea, edita e inactiva centros. Max integra esa pantalla a través de la API de Tania y el portal la enlaza.
- **02C:** utiliza el mismo par empresa–centro y lo conserva en los movimientos que requieren esa dimensión. Su diccionario no declara aún ese contexto explícitamente; el integrador debe ubicar la referencia en la base consolidada para poder consultar ejecución por centro.
- **03C:** permite seleccionar el centro en la operación de gasto que enviará a II y conserva esa referencia en el recorrido. No crea su propio catálogo editable de centros.
- **Reglas:** el presupuesto siempre requiere centro; el gasto presupuestable exige centro habilitado para la cuenta. La contrapartida bancaria del ejemplo puede omitirlo. Un centro de otra empresa o inactivo se rechaza para nuevas operaciones; la inactivación conserva el historial. No se inventan fechas de vigencia del centro.

Rutas de 01C propuestas para el mantenimiento: `GET, POST /api/v1/empresas/{codigo_empresa}/centros-costo/` y `GET, PATCH /api/v1/empresas/{codigo_empresa}/centros-costo/{codigo_centro}/`. Los cuerpos usan `codigo_centro`, `nombre_centro`, `codigo_centro_padre` y `estado_registro`; la empresa se deriva del contexto autorizado. La inactivación es un cambio de estado; no un DELETE físico. Tania confirma y publica las respuestas en OpenAPI al implementar.

## Orden de trabajo y comprobación funcional

1. **Integrador de la base:** reutilizar la empresa, incorporar usuarios/asignaciones y comunicar las tablas físicas de monedas y centros. Mantener una sola autoridad de migraciones por tabla.
2. **Tania:** coordinar este diseño con Max, Fabiana y II/III; implementar el componente común y centros, con un comando de preparación repetible para un ADM inicial, un USR de prueba y sus asignaciones a la empresa existente. Las contraseñas se proporcionan al preparar el entorno, se guardan como hash y no se publican en la documentación. Generar OpenAPI y los tipos con `make contrato`, y comprobar `make contrato-check`. El OpenAPI implementado debe reflejar este acuerdo; los cambios necesarios se registran aquí antes de coordinar a los consumidores.
3. **Max:** preparar las pantallas en paralelo y mantener los PR en Draft. Pasarlos a revisión después de disponer del contrato, integrar la API real y comprobar el recorrido.
4. **II y III:** integrar la validación de acceso y las referencias de empresa, PEN y centro. Cada equipo conserva sus reglas y su lógica contable.
5. **Equipo de integración:** comprobar una misma empresa y usuario en los tres módulos. Las ramas de trabajo van a `develop`; los incrementos revisados pasan de `develop` a `main`.

La primera entrega de acceso está lista cuando un ADM puede administrar empresas/usuarios/asignaciones, un USR inicia sesión y entra a una empresa asignada desde el portal, y los tres módulos rechazan tanto una sesión inválida como el acceso directo a otra empresa. También debe poder listarse e inactivarse un centro sin perder referencias.

Para comprobar la integración contable posterior: PEN activo, ADM y cuenta empresarial `6361001` habilitada; S/1 000 presupuestados y S/100 de gasto contabilizado por II; 01C muestra S/900 de diferencia. Ese recorrido requiere las historias de cuentas, presupuesto y ejecución; no bloquea empezar el portal. Los importes son un caso académico, no una operación ya ejecutada.

## Confirmaciones pendientes y cierre de TT02

| Punto                                                           | Estado verificable                                                                                               |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Estructura, roles y responsables de 01C                         | Definidos por Sandra; complemento y tareas publicados en `develop`.                                              |
| Uso de PEN                                                      | Confirmado por 03C según lo comunicado por Sandra.                                                               |
| Códigos iniciales de centros                                    | ADM/VEN/LOG definidos aquí para la demostración de 01C.                                                          |
| II acepta sesión común, empresa y referencia a centros          | Pendiente de confirmación del equipo II.                                                                         |
| III acepta sesión común y consumo del maestro de centros de 01C | Pendiente de confirmación del equipo III; su confirmación de PEN no cubre estos puntos.                          |
| Nombres físicos de moneda/centros y rutas de las interfaces     | Pendiente de comunicar por el integrador y los equipos; no se dispone de su SQL consolidado en este repositorio. |

Registrar cada confirmación en las tarjetas [TT02.1 #55](https://github.com/FSI-2026C/plan_contable_y_presupuestos/issues/55) y [TT02.2 #56](https://github.com/FSI-2026C/plan_contable_y_presupuestos/issues/56), mediante referencia a un PR, issue o mensaje confirmado por su responsable. Se pueden cerrar los acuerdos cuando exista esa aceptación y el mapeo necesario; no necesitan esperar toda la implementación. La definición publicada no acredita la aceptación de los otros equipos ni pruebas ejecutadas.

Referencias técnicas: [sesiones de Django](https://docs.djangoproject.com/en/5.2/topics/http/sessions/) y [protección CSRF de Django](https://docs.djangoproject.com/en/5.2/howto/csrf/).
