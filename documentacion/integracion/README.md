# Integración entre módulos

Los acuerdos descritos en la arquitectura son propuestas de integración hasta su confirmación conjunta. Un maestro compartido es una referencia común; no obliga a que todos los equipos escriban en una misma base de datos.

El seguimiento de cuentas y dimensiones con el módulo II está en [TT02.3](tt02-3-cuentas-dimensiones.md). El documento registra las respuestas de II y mantiene pendientes de aceptación los puntos que debe validar 01C.

| Elemento | Alcance de 01C | Coordinación pendiente |
| --- | --- | --- |
| Empresas, usuarios y acceso por empresa | Consumir identidad y contexto; no duplicar estos maestros | Responsable del ERP, identificadores, credenciales y validación de acceso |
| Cuentas y planes contables | Definir y mantener cuentas, naturaleza, imputabilidad y pertenencia al plan | Contrato de consulta/validación con II; acordar cómo se bloquean cambios de cuentas utilizadas |
| Centros de costo | Definir el contrato común que consumen los módulos contables | Confirmar propietario con el ERP y Costos/Personal; un catálogo por empresa, sin duplicados por módulo |
| Monedas | Presupuesto esencial en PEN | III publica catálogo y contrato de consulta; no crear un catálogo paralelo incompatible |
| Operaciones y ejecución | Consultar ejecución mensual de cuentas/centros | II registra asientos y publica netos; III origina el evento de tesorería; acordar identificadores e idempotencia |

Los contratos de cuentas, centros y presupuestos del documento de arquitectura todavía no son endpoints disponibles en este arranque. La única API implementada es `/api/v1/estado/`.

El primer CRUD exige alinear previamente el diccionario físico: el Excel heredado conserva claves compuestas y nombres de una propuesta anterior, mientras la arquitectura propone UUID técnico, código de cuenta y convenciones del dominio en español. Se mantiene el Excel como antecedente; no se lo presenta como esquema ORM ya aprobado.

La demostración final conserva el recorrido III → II → I: operación en PEN, asiento con cuentas y centro válidos, y comparación mensual de presupuesto con ejecución. Debe probarse con los servicios reales. Una respuesta simulada solo sirve para desarrollo.
