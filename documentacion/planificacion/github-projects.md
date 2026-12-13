# Seguimiento en GitHub Projects

[Volver al índice de planificación](../planificacion.md)

El Project [plan_contable_y_presupuestos_tareas](https://github.com/orgs/FSI-2026C/projects/2) tiene cinco vistas: Entregables, Para empezar, Todas las tareas, Roadmap tentativo y Mis tareas. Contiene 16 tarjetas principales y 61 subtareas, organizadas por hitos y con relaciones de dependencia. Ya existen los campos Status, Assignees, Priority, Size, Estimate, Start date, Target date, Milestone, Parent issue y Sub-issues progress, entre otros. Priority todavía no tiene opciones y no se encontró un campo de iteración.

## Cómo elegir el siguiente trabajo

| Vista                                                                     | Para qué usarla                                                          |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [Mis tareas](https://github.com/orgs/FSI-2026C/projects/2/views/5)        | Ver las subtareas de la persona que inició sesión                        |
| [Para empezar](https://github.com/orgs/FSI-2026C/projects/2/views/2)      | Elegir una tarea con estado Ready y requisitos suficientes para comenzar |
| [Entregables](https://github.com/orgs/FSI-2026C/projects/2/views/1)       | Consultar las 16 tarjetas principales y su progreso                      |
| [Todas las tareas](https://github.com/orgs/FSI-2026C/projects/2/views/3)  | Consultar las 61 subtareas y filtrar por integrante, estado o hito       |
| [Roadmap tentativo](https://github.com/orgs/FSI-2026C/projects/2/views/4) | Ver las ventanas de desarrollo de las tarjetas principales               |

1. Abrir Mis tareas y elegir una con estado Ready. Se puede añadir `status:Ready` al filtro existente para ver solo las disponibles de esa persona.
2. Pasarla a In progress al comenzar y conservar sus criterios y dependencias como referencia.
3. Si está bloqueada, consultar la relación blocked by y elegir otro trabajo disponible o resolver el requisito previo.
4. Enlazar el PR y la evidencia al terminar. Después comprobar qué dependencias quedan resueltas y mover las siguientes tareas a Ready cuando corresponda.

El desbloqueo y la aceptación requieren comprobar criterios: no se cambia automáticamente a Ready por cerrar cualquier tarea anterior. Las tareas iniciales de verificación, acuerdos y revisión del diccionario ya están en Ready; ninguna tarea funcional se marca terminada por planificarla.

## Filtros por integrante

En la barra superior del Project se pueden combinar estos filtros:

```text
label:subtarea assignee:@me
label:subtarea assignee:mramirezcc
label:subtarea assignee:tniia
label:subtarea assignee:sandra-aliaga status:Ready
```

`@me` representa a quien inició sesión. Cambiar el nombre de usuario permite consultar el trabajo de otra persona. Las tareas de Diego y Alejandra mantienen su encargado por nombre y la etiqueta `cuenta-pendiente` hasta vincular sus cuentas; todavía no aparecen mediante su usuario de GitHub.

## Tablero, dependencias y evidencia

Usar los estados existentes con un significado compartido:

| Estado      | Significado                                                                       |
| ----------- | --------------------------------------------------------------------------------- |
| Backlog     | Trabajo definido que todavía no se selecciona o necesita resolver una dependencia |
| Ready       | Criterios claros y dependencias necesarias disponibles para empezar               |
| In progress | Implementación iniciada con responsable y avance identificable                    |
| In review   | Resultado preparado para revisión, con PR y verificaciones pertinentes            |
| Done        | Criterios cumplidos, revisión y evidencia del resultado registradas               |

Las relaciones **blocked by / blocking** indican qué issue necesita a otro antes de avanzar y muestran el bloqueo en el tablero. La jerarquía de subtareas indica qué pertenece a una historia; son relaciones distintas. [Dependencias entre issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies).

Al descomponer una historia, cada subtarea debe tener un resultado verificable y un responsable principal. Las ramas y PR se enlazan con la tarjeta de trabajo. El cierre de un PR parcial no debe cerrar la historia completa si faltan sus otros criterios.

## Fechas y vista Roadmap

Para seguir las tareas por tiempo, Projects ofrece un **Roadmap**, una línea de tiempo que utiliza campos de fecha o iteración. Tu Project ya dispone de esa vista y de Start date y Target date. [Cómo funciona Roadmap](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-roadmap-layout).

1. Abrir el Project y entrar en **Roadmap tentativo**.
2. En **Date fields**, seleccionar Start date y Target date como inicio y fin.
3. Completar las fechas de las tarjetas acordadas y activar los marcadores de hitos que se necesiten.
4. Guardar la vista y actualizar fechas cuando cambie la planificación, explicando los bloqueos.

Los hitos representan los entregables del curso. El Roadmap tiene ventanas tentativas para las 16 tarjetas principales, desde el 10 de noviembre hasta el 4 de diciembre de 2026, como referencia hacia la primera semana de diciembre solicitada por el equipo. Estas fechas no son plazos oficiales ni equivalen a estimaciones de horas. El orden diario se consulta en Para empezar y en las dependencias; las fechas se ajustarán con el calendario del curso.

## Iteraciones y carga del equipo

Si el equipo acuerda periodos de trabajo, se puede añadir un campo **Iteration** y agrupar o filtrar por la iteración actual. Su duración se ajusta al calendario del curso; no hace falta imponerla para empezar. [Campos de iteración](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields).

Para el seguimiento inicial bastan el tablero, Roadmap y los hitos. Size o Estimate pueden ayudar cuando el equipo haya revisado el tamaño de las tareas. Evitar comparar como equivalentes una tarjeta pequeña y una historia que contiene todo un entregable.

## Gráficos y automatizaciones

**Insights** permite revisar distribuciones por estado, persona o iteración, y gráficos de evolución como burn-up. Son datos de trabajo registrado, no una medición automática de calidad ni de líneas implementadas. [Gráficos de Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/viewing-insights-from-your-project/about-insights-for-projects).

Los workflows incorporados pueden añadir elementos al Project y actualizar estados al cerrar issues o integrar PR. Se debe acordar cuándo cerrar una tarjeta antes de automatizar Done; la aceptación sigue siendo necesaria. [Automatizaciones disponibles](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations).

## Rutina de seguimiento propuesta

Al seleccionar trabajo, revisar criterios, tamaño, dependencias y disponibilidad de cada persona. Durante el avance, enlazar PR y registrar bloqueos concretos. Al terminar cada periodo o entregable, demostrar el resultado, revisar criterios, actualizar el estado y preparar las siguientes tarjetas.

El avance del producto se demuestra con historias aceptadas y la integración funcional. El avance individual se demuestra con subtareas, commits, PR y pruebas propios, según la [guía de evidencias](../evidencias.md). Los [encargados](reparto.md) están aprobados para su publicación. Las fechas tentativas se ajustarán cuando se confirme el calendario. La publicación no acredita la ejecución de las tareas.

## Contrato y ramas del portal y centros

Tania (`tniia`) coordina y publica en OpenAPI el contrato de HU01.1 y HU05.1. Max (`mramirezcc`) implementa HU01.2 y HU05.2; puede preparar pantallas, pero conserva sus PR en Draft hasta integrar y verificar las API de Tania. Un Draft no se marca como resultado aceptado.

Todas las ramas de trabajo abren PR hacia `develop`. La publicación se realiza mediante PR de `develop` hacia `main`, con las verificaciones del incremento integrado. No se envían ramas de trabajo directamente a `main`.
