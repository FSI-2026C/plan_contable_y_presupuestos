"""Techos y asignaciones exactos; todas las escrituras bloquean el mismo contexto."""

from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import DecimalField, F, Sum, Value
from django.db.models.functions import Coalesce
from django.utils.timezone import localdate

from . import auditoria, repositorio_centros
from .models import (
    AsignacionMensual,
    CuentaContable,
    HabilitacionCuentaCentro,
    PlanContable,
    Presupuesto,
    TechoPresupuesto,
)
from .validaciones_presupuesto import VALIDAR_IMPORTE, validar_asignacion_mensual

CERO = Decimal("0.00")


class ErrorAsignacion(Exception):
    """Error de negocio que la API adapta al formato comun del portal."""

    def __init__(self, estado, codigo, mensaje):
        super().__init__(mensaje)
        self.estado = estado
        self.codigo = codigo
        self.mensaje = mensaje


def validar_importe(importe):
    if not isinstance(importe, Decimal) or not importe.is_finite():
        raise ValidationError({"importe": "Use un decimal exacto y finito."})
    VALIDAR_IMPORTE(importe)
    if importe < CERO:
        raise ValidationError({"importe": "El importe no puede ser negativo."})


def _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto):
    try:
        plan = PlanContable.objects.select_for_update().get(
            pk=id_plan, codigo_empresa=codigo_empresa
        )
        presupuesto = Presupuesto.objects.select_for_update().get(
            pk=id_presupuesto, plan=plan
        )
    except (PlanContable.DoesNotExist, Presupuesto.DoesNotExist) as error:
        raise ErrorAsignacion(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "No se encontro el presupuesto en este contexto.",
        ) from error

    if presupuesto.estado_presupuesto != "BOR":
        raise ErrorAsignacion(
            409,
            "PRESUPUESTO_NO_EDITABLE",
            "Solo se puede modificar un presupuesto BOR.",
        )
    hoy = localdate()
    if (
        plan.estado_registro != "A"
        or plan.fecha_inicio > hoy
        or (plan.fecha_fin is not None and plan.fecha_fin < hoy)
    ):
        raise ValidationError({"id_plan": "El plan debe estar activo y vigente."})
    if presupuesto.codigo_moneda != "PEN":
        raise ValidationError({"codigo_moneda": "El presupuesto debe usar PEN."})
    return presupuesto


def _centro_activo(codigo_empresa, codigo_centro):
    centro = repositorio_centros.obtener_centro(
        codigo_empresa, codigo_centro, bloquear=True
    )
    if centro is None or centro.estado_registro != "A":
        raise ValidationError(
            {"codigo_centro": "El centro debe estar activo y pertenecer a la empresa."}
        )
    return centro


def _techo_bloqueado(presupuesto, id_techo):
    try:
        return TechoPresupuesto.objects.select_for_update().get(
            pk=id_techo, presupuesto=presupuesto
        )
    except TechoPresupuesto.DoesNotExist as error:
        raise ErrorAsignacion(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "No se encontro el techo en este presupuesto.",
        ) from error


def _total_asignado(techo):
    return (
        AsignacionMensual.objects.filter(techo=techo).aggregate(total=Sum("importe"))[
            "total"
        ]
        or CERO
    )


def techos_con_totales(presupuesto):
    """Calcula todos los totales en SQL, sin consultar asignaciones por cada fila."""
    return (
        TechoPresupuesto.objects.filter(presupuesto=presupuesto)
        .annotate(
            total_asignado=Coalesce(
                Sum("asignaciones__importe"),
                Value(CERO),
                output_field=DecimalField(max_digits=18, decimal_places=2),
            ),
        )
        .annotate(saldo_disponible=F("importe_anual") - F("total_asignado"))
    )


@transaction.atomic
def crear_techo(
    *,
    codigo_empresa,
    id_plan,
    id_presupuesto,
    codigo_centro,
    importe_anual,
    codigo_usuario,
):
    """Crea un techo unico; el llamador debe autorizar sesion, empresa y rol."""
    validar_importe(importe_anual)
    presupuesto = _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto)
    _centro_activo(codigo_empresa, codigo_centro)
    if TechoPresupuesto.objects.filter(
        presupuesto=presupuesto, codigo_centro=codigo_centro
    ).exists():
        raise ErrorAsignacion(
            409,
            "TECHO_DUPLICADO",
            "Ya existe un techo para ese centro en el presupuesto.",
        )
    techo = TechoPresupuesto(
        presupuesto=presupuesto,
        codigo_centro=codigo_centro,
        importe_anual=importe_anual,
    )
    techo.full_clean(validate_unique=False, validate_constraints=False)
    techo.save(force_insert=True)
    auditoria.registrar_evento(
        entidad="TECHO",
        identificador=techo.pk,
        accion="CREAR",
        codigo_usuario=codigo_usuario,
        cambios={
            "id_presupuesto": str(presupuesto.pk),
            "codigo_centro": codigo_centro,
            "importe_anual": str(importe_anual),
        },
    )
    return techo


@transaction.atomic
def actualizar_techo(
    *, codigo_empresa, id_plan, id_presupuesto, id_techo, importe_anual, codigo_usuario
):
    validar_importe(importe_anual)
    presupuesto = _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto)
    techo = _techo_bloqueado(presupuesto, id_techo)
    _centro_activo(codigo_empresa, techo.codigo_centro)
    if importe_anual < _total_asignado(techo):
        raise ErrorAsignacion(
            409, "TECHO_INSUFICIENTE", "El techo no puede ser menor que lo ya asignado."
        )
    anterior = techo.importe_anual
    if anterior == importe_anual:
        return techo
    techo.importe_anual = importe_anual
    techo.save(update_fields=["importe_anual"])
    auditoria.registrar_evento(
        entidad="TECHO",
        identificador=techo.pk,
        accion="ACTUALIZAR",
        codigo_usuario=codigo_usuario,
        cambios={
            "importe_anterior": str(anterior),
            "importe_anual": str(importe_anual),
        },
    )
    return techo


@transaction.atomic
def guardar_asignacion(
    *,
    codigo_empresa,
    id_plan,
    id_presupuesto,
    id_techo,
    id_cuenta,
    mes,
    importe,
    codigo_usuario,
):
    """Reemplaza el importe de la clave techo/cuenta/mes, sin sumarlo al anterior."""
    validar_importe(importe)
    if isinstance(mes, bool) or not isinstance(mes, int) or not 1 <= mes <= 12:
        raise ValidationError({"mes": "Use un mes entero entre 1 y 12."})
    presupuesto = _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto)
    techo = _techo_bloqueado(presupuesto, id_techo)
    _centro_activo(codigo_empresa, techo.codigo_centro)
    try:
        cuenta = CuentaContable.objects.select_for_update().get(
            pk=id_cuenta, plan_id=id_plan
        )
    except CuentaContable.DoesNotExist as error:
        raise ErrorAsignacion(
            404, "REGISTRO_NO_ENCONTRADO", "No se encontro la cuenta en este plan."
        ) from error
    HabilitacionCuentaCentro.objects.select_for_update().filter(
        cuenta=cuenta, codigo_centro=techo.codigo_centro
    ).first()
    validar_asignacion_mensual(
        cuenta=cuenta,
        codigo_centro=techo.codigo_centro,
        fecha_operacion=date(presupuesto.anio, mes, 1),
        mes=mes,
        importe=importe,
        codigo_base_pcge=cuenta.nodo_pcge_id,
        tiene_detalle_empresarial=len(cuenta.codigo_cuenta) > len(cuenta.nodo_pcge_id),
    )
    existente = AsignacionMensual.objects.filter(
        techo=techo, cuenta=cuenta, mes=mes
    ).first()
    anterior = existente.importe if existente else CERO
    if _total_asignado(techo) - anterior + importe > techo.importe_anual:
        raise ErrorAsignacion(
            409,
            "TECHO_EXCEDIDO",
            "La suma de asignaciones supera el techo anual del centro.",
        )
    if existente is not None and anterior == importe:
        return existente, False
    creada = existente is None
    asignacion = existente or AsignacionMensual(techo=techo, cuenta=cuenta, mes=mes)
    asignacion.importe = importe
    asignacion.save()
    auditoria.registrar_evento(
        entidad="ASIGNACION",
        identificador=asignacion.pk,
        accion="CREAR" if creada else "ACTUALIZAR",
        codigo_usuario=codigo_usuario,
        cambios={
            "id_techo": str(techo.pk),
            "id_cuenta": str(cuenta.pk),
            "mes": mes,
            "importe_anterior": str(anterior),
            "importe": str(importe),
        },
    )
    return asignacion, creada
