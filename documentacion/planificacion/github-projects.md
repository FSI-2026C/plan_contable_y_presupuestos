# Seguimiento en GitHub Projects

[Volver al índice de planificación](../planificacion.md)

El Project [plan_contable_y_presupuestos_tareas](https://github.com/orgs/FSI-2026C/projects/2) tiene cinco vistas: Backlog, Priority board, Team items, Roadmap y My items. Contiene 16 tarjetas principales y 61 subtareas, organizadas por hitos y con relaciones de dependencia. Ya existen los campos Status, Assignees, Priority, Size, Estimate, Start date, Target date, Milestone, Parent issue y Sub-issues progress, entre otros. Priority todavía no tiene opciones y no se encontró un campo de iteración.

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

1. Abrir el Project y entrar en **Roadmap**.
2. En **Date fields**, seleccionar Start date y Target date como inicio y fin.
3. Completar las fechas de las tarjetas acordadas y activar los marcadores de hitos que se necesiten.
4. Guardar la vista y actualizar fechas cuando cambie la planificación, explicando los bloqueos.

Los hitos del repositorio representan los entregables del curso. Sus fechas se incorporan cuando estén confirmadas. No se asignan fechas ficticias ni se confunde una fecha prevista con una entrega terminada.

## Iteraciones y carga del equipo

Si el equipo acuerda periodos de trabajo, se puede añadir un campo **Iteration** y agrupar o filtrar por la iteración actual. Su duración se ajusta al calendario del curso; no hace falta imponerla para empezar. [Campos de iteración](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields).

Para el seguimiento inicial bastan el tablero, Roadmap y los hitos. Size o Estimate pueden ayudar cuando el equipo haya revisado el tamaño de las tareas. Evitar comparar como equivalentes una tarjeta pequeña y una historia que contiene todo un entregable.

## Gráficos y automatizaciones

**Insights** permite revisar distribuciones por estado, persona o iteración, y gráficos de evolución como burn-up. Son datos de trabajo registrado, no una medición automática de calidad ni de líneas implementadas. [Gráficos de Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/viewing-insights-from-your-project/about-insights-for-projects).

Los workflows incorporados pueden añadir elementos al Project y actualizar estados al cerrar issues o integrar PR. Se debe acordar cuándo cerrar una tarjeta antes de automatizar Done; la aceptación sigue siendo necesaria. [Automatizaciones disponibles](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations).

## Rutina de seguimiento propuesta

Al seleccionar trabajo, revisar criterios, tamaño, dependencias y disponibilidad de cada persona. Durante el avance, enlazar PR y registrar bloqueos concretos. Al terminar cada periodo o entregable, demostrar el resultado, revisar criterios, actualizar el estado y preparar las siguientes tarjetas.

El avance del producto se demuestra con historias aceptadas y la integración funcional. El avance individual se demuestra con subtareas, commits, PR y pruebas propios, según la [guía de evidencias](../evidencias.md). Los [encargados](reparto.md) están aprobados para su publicación. Las fechas se incorporarán cuando se confirme el calendario. La publicación no acredita la ejecución de las tareas.
