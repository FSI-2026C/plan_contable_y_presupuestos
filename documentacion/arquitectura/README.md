# Arquitectura del módulo I

`Arquitectura_grupo_01C.pdf` y `latex/Arquitectura_grupo_01C.tex` conservan el diseño completo, los ocho integrantes, los roles y el plan de desarrollo. Compilar desde `latex/` con `make pdf`.

El documento describe el módulo completo; la base del repositorio solo prepara el arranque técnico. La primera entrega funcional y la integración final siguen pendientes. Los acuerdos externos de empresas, identidad, centros y moneda se registran en `../integracion/README.md`.

La estructura utiliza `frontend/` para el proyecto Vite y `backend/` para Django. `services.py`, `selectors.py` e `integrations/` se incorporarán cuando aparezcan sus primeras reglas o adaptadores; no contienen implementaciones ficticias en el arranque.

El plan de desarrollo organiza responsabilidades; no constituye una asignación actual de issues o tareas individuales. El reparto se acordará con el equipo según el resultado funcional que deba demostrar cada integrante.

Para el primer recorrido entre 01C, 02C y 03C, la [guía mínima de integración](../integracion/minimo-funcional.md) concreta la propuesta vigente de portal, sesión, roles ADM/USR, moneda y centros. Las referencias anteriores del PDF a identidad general del ERP, JWT u otros roles se conservan como antecedente y no añaden requisitos a ese mínimo. La adopción externa pendiente está identificada en la guía.
