# Diccionario y catálogo

- [grupo_01C.xlsx](grupo_01C.xlsx): diccionario lógico heredado, conservado para revisión. Descargarlo y abrirlo en una hoja de cálculo para revisar entidades, atributos y relaciones.
- [catalogo_inicial_pcge.csv](catalogo_inicial_pcge.csv): selección inicial de 23 ramas del Plan Contable General Empresarial (PCGE); las bases 6211, 6352 y 6361 están marcadas para el presupuesto esencial.
- [grupos_cuentas.csv](grupos_cuentas.csv): explica 12, 60 y 61; distingue la rama 90 como configuración empresarial del elemento 9.

Los CSV son tablas de texto que se pueden revisar directamente en GitHub o abrir en una hoja de cálculo. La columna `presupuesto_esencial` utiliza `S` para las bases seleccionadas y `N` para las demás. `preparacion_para_imputar` indica si la rama necesita un detalle empresarial antes de registrar movimientos.

La arquitectura desarrolla cuentas agrupadoras y cuentas empresariales imputables. Los CSV todavía no son fixtures ni un comando de carga: requieren ancestros, plan y empresa válidos.

Antes de implementar modelos hay que reconciliar claves y nombres del Excel con la identificación y nomenclatura previstas en la arquitectura. No crear una segunda definición SQL paralela a las migraciones Django.
