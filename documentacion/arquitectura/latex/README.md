# Arquitectura del grupo 01C en LaTeX

El documento incluye la arquitectura del módulo completo y el plan de desarrollo por entregables, con responsables, dependencias y criterios de finalización. La portada conserva los ocho integrantes y roles en el orden proporcionado.

## Presentación

Papel A4, márgenes de 2.5 cm, tipografía clásica de LaTeX y texto de 12 puntos. Los títulos y subtítulos tienen el mismo tamaño y utilizan el color institucional `#7d0b14`. El documento no muestra fecha ni número de versión, y no incluye una sección de fuentes ni una revisión de trabajos ajenos. La integración se presenta en términos de coordinación y acuerdos entre equipos.

## Compilar

Desde esta carpeta:

```sh
make pdf
```

Se necesita una distribución TeX con pdfLaTeX y los paquetes del preámbulo: babel en español, geometry, graphicx, xcolor, titlesec, booktabs, tabularx, longtable, amsmath, tikz, enumitem, needspace, tocloft, listings, microtype, hyperref y fancyhdr. El logo está incluido en `assets/logo_unsa.jpg`; no requiere rutas personales ni acceso de red.

El PDF se genera en `build/` y se copia a `../Arquitectura_grupo_01C.pdf`. Para modificar contenido, editar `Arquitectura_grupo_01C.tex` y volver a compilar. `make limpiar` elimina únicamente los archivos de compilación enumerados en el Makefile.

La entrega contiene documentación de arquitectura y planificación. Los ejemplos de API y comandos OpenAPI describen el procedimiento de implementación; no representan un CRUD ejecutado.

El PDF incluye el estándar PCGE y un catálogo inicial de 23 ramas con descripciones resumidas. El paquete contiene `catalogo_inicial_pcge.csv` como material editable adicional; compilar el documento no requiere importar ese archivo. La selección necesita sus ancestros y la parametrización de las cuentas empresariales antes de utilizarse en un backend.

La planificación incluye una matriz de coordinación con el ERP, Costos/Personal, Módulo II, Módulo III y Arquitectura general. Distingue los acuerdos externos de las decisiones funcionales de 01C y aclara que los centros son comunes por empresa y que un maestro compartido no obliga a utilizar una base física compartida.

El alcance esencial ya define reglas de 01C: gastos con bases 6211, 6352 y 6361, centros de demostración ADM/VEN/LOG, presupuesto anual en PEN con asignación mensual, estados BOR/APR/ANU y roles Consulta/Responsable contable. La demostración integrada utiliza III para moneda y salida de tesorería, II para contabilización y ejecución e I para maestros y comparación mensual. Las respuestas simuladas sirven durante el desarrollo, pero no acreditan integración final. La columna `presupuesto_esencial` del CSV marca las tres bases habilitadas para presupuesto en este alcance.

La convención del módulo es español para los identificadores de negocio, el nombre de la app, las rutas y campos JSON: `estructura_contable`, `codigo_cuenta`, `id_cuenta_padre` y `/empresas/.../planes/.../cuentas/`. Se conservan los nombres técnicos de Django, las bibliotecas y HTTP. Los ejemplos del documento y el Makefile se ajustan a esta convención.

El documento explica expresamente las cuentas agrupadoras 12, 60 y 61 y distingue la rama 90 como configuración empresarial del elemento 9. `grupos_cuentas.csv` incluye esta distinción; no mezcla la cuenta interna 90 con los códigos del catálogo oficial.

La estructura del backend conserva las convenciones de Django: `backend/manage.py`, `config/`, `apps/estructura_contable/`, `apps.py`, `admin.py`, `models.py`, `serializers.py`, `views.py`, `urls.py`, `migrations/` y `tests/`. Los archivos organizativos `services.py` y `selectors.py` mantienen esos nombres; las funciones y clases de negocio se escriben en español.
