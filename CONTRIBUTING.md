# Contribuir al módulo

Cada integrante puede implementar código, pruebas o configuración ejecutable. El rol organiza una responsabilidad y no restringe las carpetas que puede modificar. Las tareas se definirán con el equipo; este documento no las asigna.

## Flujo de trabajo

1. Seleccionar trabajo del [backlog](documentacion/planificacion.md), revisar sus dependencias, actualizar `develop` y crear una rama siguiendo los [nombres de ramas](#nombres-de-ramas).
2. Trabajar en un cambio pequeño con un resultado comprobable. Coordinar antes de modificar contratos o archivos que esté utilizando otra persona.
3. Aplicar `make formato`; ejecutar las verificaciones relacionadas y, antes de solicitar revisión, `make check` con PostgreSQL disponible.
4. Revisar `git diff` y crear commits siguiendo los [mensajes de commit](#mensajes-de-commit). Cada persona usa su identidad de Git y un correo vinculado a su GitHub.
5. Abrir un PR hacia `develop` con el cambio, verificación y evidencia. Solicitar revisión a otro integrante. Una revisión no equivale a autoría del código.
6. Integrar en `develop` cuando se cumplan los criterios y las verificaciones. Para publicar un incremento validado, abrir un PR de `develop` hacia `main` y revisar el recorrido integrado antes del merge.

El flujo acordado es `rama de trabajo → develop → main`. Las ramas `feat/`, `fix/`, `test/`, `refactor/` y `chore/` se integran primero en `develop`; no se abren PR directos desde esas ramas hacia `main`. `main` recibe los incrementos revisados de `develop`. No se hacen pushes directos a estas ramas como parte del trabajo individual.

En una pila de PR, el seguimiento puede tener temporalmente como base la rama del PR anterior para mostrar solo sus cambios. Primero se integra el PR padre en `develop`; después se cambia la base del seguimiento a `develop`, se ejecutan sus verificaciones y se integra allí. No se fusiona el seguimiento en la rama de otro integrante.

Para el portal y los centros, Tania coordina el contrato con Max, Fabiana y los consumidores de II/III, y lo publica en OpenAPI. Max puede preparar sus pantallas en paralelo, pero mantiene su PR en Draft mientras el contrato o la API necesarios no estén disponibles. Solo lo pasa a listo para revisión después de integrar y comprobar el backend real. Un Draft no acredita integración terminada.

Se propone conservar los commits de cada autor al integrar mediante un merge commit, sujeto a las reglas del repositorio. Evitar dividir artificialmente cambios, añadir código innecesario o producir commits vacíos para aumentar métricas. Las líneas modificadas sirven como indicio de actividad; no sustituyen un resultado funcional. Los archivos generados y lockfiles tampoco acreditan que se haya implementado su contenido manualmente.

## Nombres de ramas

Crear una rama por cambio concreto a partir de `develop`. Usar esta estructura:

```text
tipo/descripcion-en-kebab-case
```

El prefijo identifica el propósito. La descripción se escribe en español, en minúsculas, sin tildes ni espacios y con guiones entre palabras; por ejemplo, `feat/crear-cuentas`. Usar el cambio como nombre, en lugar del nombre del integrante o su rol.

| Prefijo     | Cuándo usarlo                                             | Ejemplo                             |
| ----------- | --------------------------------------------------------- | ----------------------------------- |
| `feat/`     | Incorporar una funcionalidad                              | `feat/crear-cuentas`                |
| `fix/`      | Corregir un error                                         | `fix/validar-codigo-cuenta`         |
| `test/`     | Agregar o mejorar pruebas                                 | `test/consulta-de-cuentas`          |
| `refactor/` | Reorganizar código conservando su comportamiento          | `refactor/servicio-de-presupuestos` |
| `chore/`    | Documentación, dependencias, herramientas o configuración | `chore/documentar-contribucion`     |

Por ejemplo, para empezar la creación de cuentas desde una `develop` actualizada:

```sh
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch -c feat/crear-cuentas
```

Las ramas de documentación, CI y contenedores usan `chore/`. Sus commits pueden usar tipos más específicos, como `docs`, `ci` o `build`; el prefijo de la rama y el tipo de cada commit no tienen que coincidir.

## Mensajes de commit

Se adopta [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/). Para este proyecto, el tipo se escribe en inglés y minúsculas; la descripción, en español y con un verbo que indique la acción.

```text
tipo(ambito): descripcion breve
```

El ámbito es opcional: identifica la parte afectada, como `cuentas`, `presupuestos`, `api`, `frontend` o `docker`. También es válido `docs: explicar la instalacion local`. Se recomienda mantener la primera línea en un máximo de 72 caracteres y sin punto final; esta longitud es una convención del equipo.

| Tipo       | Cuándo usarlo                                                | Ejemplo                                              |
| ---------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| `feat`     | Agregar una funcionalidad                                    | `feat(cuentas): agregar consulta por codigo`         |
| `fix`      | Corregir un error                                            | `fix(presupuestos): rechazar importes negativos`     |
| `docs`     | Cambiar documentación                                        | `docs: explicar los pasos de instalacion`            |
| `style`    | Cambiar formato sin modificar el comportamiento              | `style(frontend): aplicar formato a los componentes` |
| `refactor` | Reorganizar código sin agregar funciones ni corregir errores | `refactor(cuentas): extraer validacion del codigo`   |
| `test`     | Agregar o modificar pruebas                                  | `test(cuentas): cubrir codigos duplicados`           |
| `build`    | Cambiar dependencias o la construcción de la aplicación      | `build(docker): ajustar la imagen del backend`       |
| `ci`       | Cambiar la integración continua                              | `ci: comprobar los tipos del frontend`               |
| `chore`    | Mantenimiento que no corresponde a otro tipo                 | `chore: ajustar archivos ignorados por git`          |
| `perf`     | Mejorar rendimiento conservando el resultado                 | `perf(cuentas): reducir consultas del listado`       |
| `revert`   | Revertir un cambio anterior                                  | `revert: deshacer el filtro de cuentas inactivas`    |

`style` corresponde al formato del código. Una modificación visual de la aplicación se clasifica según su objetivo: `feat` para una función nueva o `fix` para corregir un defecto.

Para explicar el motivo, agregar un cuerpo separado del título por una línea en blanco:

```text
fix(presupuestos): rechazar importes negativos

Validar el importe antes de guardar para evitar asignaciones
mensuales que contradigan las reglas del presupuesto.
```

Si el cambio rompe compatibilidad, agregar `!` antes de los dos puntos y explicar cómo deben adaptarse los consumidores:

```text
feat(api)!: cambiar el identificador de consulta de cuentas

BREAKING CHANGE: la consulta requiere id_cuenta en lugar de codigo_cuenta.
Los consumidores deben actualizar el parametro antes de integrar el cambio.
```

Estos ejemplos ilustran el formato; no representan funcionalidades implementadas ni cambios de contrato acordados. Todo cambio incompatible requiere coordinación con los consumidores de la API.

Cada commit debe describir un cambio coherente y revisable. Evitar mensajes como `avance`, `cosas` o `final`. Cuando exista una tarea, se puede agregar su referencia en el cuerpo del mensaje; todavía no se exige un número de tarea.

Las convenciones de ramas y mensajes se comprueban durante la revisión del PR. Los hooks actuales verifican formato y lint; no validan automáticamente estos nombres ni los mensajes de commit.

## Formato y nombres

- Conservar la estructura y archivos convencionales de Django y Vite/React.
- Usar español sin tildes en los identificadores de negocio: `codigo_cuenta`, `CuentaContable`, `consultarCuenta`. Mantener nombres técnicos de bibliotecas, cabeceras y configuración.
- En Python usar snake_case para funciones y variables, PascalCase para clases, Ruff y docstrings breves cuando aporten información.
- En TypeScript usar camelCase y PascalCase, Prettier y ESLint. Los controles llevan llaves y varias líneas, con separación antes y después de las estructuras. Separar consultas, transformación de datos y lógica de negocio del JSX.
- Manejar errores explícitamente. Registrar detalles en el servidor y devolver mensajes seguros. No usar capturas vacías ni mostrar éxito después de un fallo.
- No agregar comentarios que repitan el código. Mantener comentarios técnicos en inglés y ASCII.

```ts
if (!cuenta.imputable) {
  return;
}

for (const centro of centros) {
  validarCentro(centro);
}
```

Los hooks usan un único flujo con prek y las herramientas declaradas en el proyecto. Ejecutar `make hooks` después de instalar dependencias. Los hooks comprueban los archivos de cada componente afectado; la suite completa corresponde a `make check` y CI.

## Contratos, modelos y evidencia

Cambiar primero serializers/vistas, ejecutar `make contrato` y revisar el esquema y los tipos regenerados. Tras normalizar la primera instantánea, no editar esos archivos a mano. Si cambia un modelo, generar y revisar su migración; no duplicar su DDL en scripts SQL sueltos.

Tania coordina la definición de rutas, cuerpos, respuestas, autenticación, empresa autorizada y errores del portal y centros con los consumidores. La versión implementada se publica en `documentacion/contratos/openapi.yaml`, se regenera el cliente y se comprueba con `make contrato-check`. Las propuestas se identifican como pendientes hasta tener contrato y API utilizables. Los PR de backend y frontend tienen como base `develop`.

El primer CRUD debe incluir aislamiento por empresa, permisos y casos de error. El portal común administra una sola estructura de empresas y usuarios en la base compartida; los módulos no duplican estos maestros. Consultar [integración](documentacion/integracion/README.md).

La definición de terminado exige el resultado funcional acordado, verificación pertinente, documentación afectada y revisión. Un check verde por sí solo no acredita la integración con otros módulos. Ver [evidencias](documentacion/evidencias.md) para distinguir aportes individuales y colectivos.
