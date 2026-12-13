# TT02.3 · Acuerdo de consulta de cuentas y dimensiones

**Proyecto:** Plan Contable y Presupuestos (01C)  
**Módulo proveedor:** I — Plan Contable y Presupuestos  
**Módulo consumidor:** II — Motor Contable Transaccional  
**Responsable de la subtarea:** Fabiana Rojas Condori  
**Estado:** decisiones internas de I aprobadas por Sandra el 13/12/2026; respuestas previas de II registradas, adopcion y aceptacion conjunta pendientes. La [decision vigente de 01C](contrato-interno-01c.md) prevalece sobre los pendientes internos de esta propuesta historica.  
**Fecha de la propuesta inicial:** 17/11/2026

## Objetivo y alcance

Registrar la coordinación entre los módulos I y II de la tribu financiera sobre la identificación y consulta de cuentas y centros de costo, la conservación de referencias históricas y los cambios concurrentes durante el registro de un asiento.

Este documento describe acuerdos de integración y propuestas para revisión. No afirma que los endpoints estén implementados ni que exista una transacción atómica entre ambos módulos. La ruta y el contrato HTTP definitivos se documentarán en OpenAPI después de su aceptación.

## Acuerdos registrados por II

El texto de coordinación compartido registra que el Grupo 2 acepta las propuestas con los ajustes descritos a continuación. Su representante técnico es Wilson Freddy Carlos Ccamaqque, arquitecto del módulo II. La fecha de confirmación indicada es 19/11/2026.

### Identificación de cuentas

- II acepta usar el UUID de la cuenta como referencia técnica y `codigo_cuenta`, como texto de hasta 24 caracteres, para su identificación funcional.
- II guardará ambos datos en sus reglas de contabilización y sus líneas de asiento.
- II se compromete a ampliar de 20 a 24 caracteres su campo de código de cuenta en `asiento_linea`.
- La referencia al código no reemplaza el UUID. El código de cuenta debe permanecer inmutable desde su creación, según la propuesta de I.

### Identificación de centros de costo

- II acepta identificar el centro mediante la empresa y el código de centro (`EmpCod`, `CcoCod`); no dependerá de un UUID del centro.
- En las líneas de asiento, la empresa se obtiene del contexto de empresa de la cabecera y el código del centro se conserva en la línea.
- El centro es opcional por línea cuando la cuenta no lo requiere. II solicita que la consulta de cuenta informe `requiere_centro`.
- Si se informa un centro, II comprobará que corresponda a la empresa, esté activo y esté habilitado para la cuenta.
- Los auxiliares quedan fuera del alcance de esta entrega.

### Uso histórico

- II acepta la baja lógica: no se eliminan cuentas o centros físicamente para corregir su estado.
- En cada línea contabilizada, II conservará una copia inmutable de `cuenta_id`, `codigo_cuenta`, `nombre_cuenta`, `codigo_centro` y `nombre_centro`, según corresponda.
- Un asiento contabilizado no se modifica ni se elimina; las correcciones se realizan mediante extorno.
- II solicita que las consultas de cuentas o centros dados de baja puedan devolverlos con estado inactivo, en vez de ocultarlos como inexistentes. La aceptación de este comportamiento por I está pendiente.
- II ofrecería una consulta de solo lectura para indicar si una cuenta tiene movimientos y la fecha del último movimiento. La ruta y el contrato de esa consulta requieren coordinación adicional.

### Cambios durante el registro

II propone validar las cuentas y centros con I **antes** de abrir su transacción local (`transaction.atomic`). No realizará llamadas HTTP mientras mantiene bloqueos de la transacción del asiento.

1. II recibe el evento y valida su estructura e idempotencia.
2. Con la regla contable aplicable, identifica las cuentas y centros que utilizará.
3. II consulta I en contexto de empresa y plan, usando la fecha contable como fecha efectiva.
4. Si las referencias son válidas, II abre su transacción local y registra el asiento junto con la copia de las referencias. No consulta I dentro de esa transacción.
5. Si una referencia no es válida, II no contabiliza el evento y lo deja rechazado con un motivo identificable.
6. Al reprocesar un evento rechazado, II vuelve a consultar I; no reutiliza una validación anterior.
7. Si I no responde o informa indisponibilidad, II no contabiliza con datos supuestos; deja el evento rechazado como reintentable.

II acepta que no hay una transacción atómica entre los módulos. Su propuesta considera la validación como el punto de corte: una cuenta válida al momento de la consulta puede desactivarse después sin invalidar el asiento ya registrado. Esta política y cualquier mecanismo de vigencia o revisión deben ser aceptados por I antes de considerarse un acuerdo conjunto.

## Información que II solicita a I

II solicita que la consulta de cuenta incluya, como mínimo:

| Dato | Propósito |
| --- | --- |
| `cuenta_id` | Identificador técnico UUID |
| `codigo_cuenta` | Código funcional, como texto de hasta 24 caracteres |
| `nombre` | Descripción para consulta y conservación histórica |
| `estado` | Indicar si la cuenta está activa o inactiva |
| `imputable` | Confirmar si la cuenta admite imputaciones |
| `fecha_inicio`, `fecha_fin` | Validar vigencia en la fecha efectiva |
| `requiere_centro` | Indicar si la operación necesita un centro |
| `centros_habilitados` | Validar la dimensión para la cuenta, si corresponde |

También queda pendiente acordar cómo II obtiene el plan vigente (`id_plan`) de una empresa. II propone un único plan activo por empresa y una consulta para obtenerlo; I debe revisar y aceptar o ajustar esa propuesta.

## Ejemplo ilustrativo

La siguiente respuesta muestra los datos que II solicita. Es un ejemplo de coordinación, **no una ruta ni una respuesta de una API implementada**:

```json
{
  "cuenta_id": "UUID de la cuenta",
  "codigo_cuenta": "63521001",
  "nombre": "Alquiler de local - oficina",
  "estado": "A",
  "imputable": true,
  "requiere_centro": true,
  "fecha_inicio": "2026-01-01",
  "fecha_fin": null,
  "centros_habilitados": ["ADM01", "VEN01"]
}
```

Si una referencia no es válida o no se puede verificar, II propone no contabilizar y devolver al emisor del evento un rechazo `422` con un código de motivo, por ejemplo `CENTRO_NO_HABILITADO_PARA_CUENTA` o `PLAN_CONTABLE_NO_DISPONIBLE`. El formato definitivo de los errores y la correspondencia con las respuestas de I quedan sujetos al contrato OpenAPI acordado.

## Pendientes de aceptación por I

- Confirmar los identificadores y campos del contrato de consulta de cuentas.
- Confirmar cómo se consultará el plan vigente de una empresa y si puede haber más de un plan activo.
- Confirmar la identificación de centros por empresa y código, y el dato `requiere_centro`.
- Acordar si las consultas seguirán devolviendo cuentas y centros inactivos para permitir interpretar el historial.
- Acordar la consulta de solo lectura que ofrecería II sobre movimientos y fecha del último movimiento de una cuenta, y cómo la consumirá I antes de desactivarla. Su disponibilidad, ruta y contrato siguen pendientes de confirmación conjunta.
- Confirmar el comportamiento ante cambios concurrentes, la fecha efectiva y el punto de corte de la validación.
- Definir las rutas, autenticación, ejemplos y errores en el contrato OpenAPI. La documentación de integración actual indica que esos endpoints todavía no están disponibles en este arranque.
