"""Approval and cancellation rules for a persisted budget version."""

from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from . import auditoria, repositorio_centros
from .asignaciones import ErrorAsignacion
from .models import (
    AsignacionMensual,
    CuentaContable,
    HabilitacionCuentaCentro,
    PlanContable,
    Presupuesto,
    TechoPresupuesto,
)
from .validaciones_presupuesto import validar_asignacion_mensual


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
            404, "REGISTRO_NO_ENCONTRADO", "No se encontró el presupuesto solicitado."
        ) from error
    return plan, presupuesto


def _validar_contenido(codigo_empresa, presupuesto):
    techos = list(
        TechoPresupuesto.objects.select_for_update()
        .filter(presupuesto=presupuesto)
        .order_by("codigo_centro", "pk")
    )
    if not techos:
        raise ValidationError({"techos": "Agregue al menos un techo antes de aprobar."})

    asignaciones = list(
        AsignacionMensual.objects.select_for_update()
        .filter(techo__presupuesto=presupuesto)
        .select_related("techo")
        .order_by("techo_id", "cuenta_id", "mes", "pk")
    )
    if not asignaciones:
        raise ValidationError(
            {"asignaciones": "Agregue al menos una asignación válida antes de aprobar."}
        )

    total_por_techo = {techo.pk: Decimal("0.00") for techo in techos}
    for techo in techos:
        centro = repositorio_centros.obtener_centro(
            codigo_empresa, techo.codigo_centro, bloquear=True
        )
        if centro is None or centro.estado_registro != "A":
            raise ValidationError(
                {
                    "codigo_centro": (
                        "Todos los centros presupuestados deben seguir activos."
                    )
                }
            )

    for asignacion in asignaciones:
        techo = asignacion.techo
        cuenta = CuentaContable.objects.select_for_update().get(
            pk=asignacion.cuenta_id, plan_id=presupuesto.plan_id
        )
        HabilitacionCuentaCentro.objects.select_for_update().filter(
            cuenta=cuenta, codigo_centro=techo.codigo_centro
        ).first()
        validar_asignacion_mensual(
            cuenta=cuenta,
            codigo_centro=techo.codigo_centro,
            fecha_operacion=date(presupuesto.anio, asignacion.mes, 1),
            mes=asignacion.mes,
            importe=asignacion.importe,
            codigo_base_pcge=cuenta.nodo_pcge_id,
            tiene_detalle_empresarial=(
                len(cuenta.codigo_cuenta) > len(cuenta.nodo_pcge_id)
            ),
        )
        total_por_techo[techo.pk] += asignacion.importe

    excedidos = [
        techo.codigo_centro
        for techo in techos
        if total_por_techo[techo.pk] > techo.importe_anual
    ]
    if excedidos:
        raise ValidationError(
            {"techos": f"Las asignaciones exceden el techo de: {', '.join(excedidos)}."}
        )


@transaction.atomic
def aprobar_presupuesto(*, codigo_empresa, id_plan, id_presupuesto, codigo_usuario):
    plan, presupuesto = _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto)
    if presupuesto.estado_presupuesto != "BOR":
        raise ErrorAsignacion(
            409, "TRANSICION_NO_PERMITIDA", "Solo un presupuesto BOR puede aprobarse."
        )
    if plan.estado_registro != "A":
        raise ValidationError({"id_plan": "El plan debe estar activo."})

    _validar_contenido(codigo_empresa, presupuesto)
    presupuesto.estado_presupuesto = "APR"
    try:
        presupuesto.save(update_fields=["estado_presupuesto"])
    except IntegrityError as error:
        raise ErrorAsignacion(
            409,
            "PRESUPUESTO_APROBADO_EXISTENTE",
            "Ya existe un presupuesto aprobado para el plan y año.",
        ) from error

    auditoria.registrar_evento(
        entidad="PRESUPUESTO",
        identificador=presupuesto.pk,
        accion="APROBAR",
        codigo_usuario=codigo_usuario,
        cambios={
            "estado_anterior": "BOR",
            "estado_presupuesto": "APR",
            "id_plan": str(plan.pk),
            "anio": presupuesto.anio,
            "version": presupuesto.version,
        },
    )
    return presupuesto


@transaction.atomic
def anular_presupuesto(
    *, codigo_empresa, id_plan, id_presupuesto, codigo_usuario, motivo
):
    _, presupuesto = _presupuesto_bloqueado(codigo_empresa, id_plan, id_presupuesto)
    if presupuesto.estado_presupuesto != "APR":
        raise ErrorAsignacion(
            409, "TRANSICION_NO_PERMITIDA", "Solo un presupuesto APR puede anularse."
        )
    motivo = motivo.strip()
    if not motivo:
        raise ValidationError({"motivo": "Indique el motivo de anulación."})

    presupuesto.estado_presupuesto = "ANU"
    presupuesto.save(update_fields=["estado_presupuesto"])
    auditoria.registrar_evento(
        entidad="PRESUPUESTO",
        identificador=presupuesto.pk,
        accion="ANULAR",
        codigo_usuario=codigo_usuario,
        motivo=motivo,
        cambios={
            "estado_anterior": "APR",
            "estado_presupuesto": "ANU",
            "id_plan": str(presupuesto.plan_id),
            "anio": presupuesto.anio,
            "version": presupuesto.version,
        },
    )
    return presupuesto
