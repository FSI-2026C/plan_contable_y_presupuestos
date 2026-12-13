"""Validate account and cost center dimensions for operational dates."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from . import repositorio_centros
from .models import CuentaContable, HabilitacionCuentaCentro, PlanContable


def obtener_cuenta_persistida(referencia, *, bloquear=False):
    """Recarga la cuenta; nunca confia en atributos suministrados por el llamador."""
    identificador = getattr(referencia, "id_cuenta", referencia)
    consulta = CuentaContable.objects
    if bloquear:
        consulta = consulta.select_for_update()
    try:
        return consulta.get(pk=identificador)
    except (CuentaContable.DoesNotExist, ValueError, TypeError) as error:
        raise ValidationError({"id_cuenta": "La cuenta no existe."}) from error


def validar_vigencia_cuenta(cuenta, fecha_operacion):
    """Ensure the account is active and valid on the requested date."""
    if cuenta.estado_registro != "A":
        raise ValidationError({"id_cuenta": "La cuenta debe estar activa."})

    if fecha_operacion < cuenta.fecha_inicio or (
        cuenta.fecha_fin is not None and fecha_operacion > cuenta.fecha_fin
    ):
        raise ValidationError(
            {"id_cuenta": "La cuenta no está vigente en la fecha de operación."}
        )

    if not cuenta.imputable:
        raise ValidationError({"id_cuenta": "La cuenta debe admitir imputaciones."})


@transaction.atomic
def habilitar_centro(cuenta, codigo_centro, fecha_operacion):
    """Enable one active center for an account within its plan company."""
    cuenta = obtener_cuenta_persistida(cuenta, bloquear=True)
    validar_vigencia_cuenta(cuenta, fecha_operacion)
    plan = _obtener_plan_vigente(cuenta.plan_id, fecha_operacion)
    centro = repositorio_centros.obtener_centro(plan.codigo_empresa, codigo_centro)

    if centro is None:
        raise ValidationError(
            {"codigo_centro": "El centro no pertenece a la empresa de la cuenta."}
        )

    if centro.estado_registro != "A":
        raise ValidationError(
            {"codigo_centro": "No se puede habilitar un centro inactivo."}
        )

    try:
        with transaction.atomic():
            existente = _buscar_habilitacion(cuenta.id_cuenta, codigo_centro)

            if existente is not None:
                if existente.estado_registro == "A":
                    raise ValidationError(
                        {"codigo_centro": "La cuenta ya tiene habilitado este centro."}
                    )

                existente.plan_id = cuenta.plan_id
                existente.estado_registro = "A"
                existente.save(update_fields=["plan", "estado_registro"])
                return existente

            return HabilitacionCuentaCentro.objects.create(
                plan_id=cuenta.plan_id,
                cuenta_id=cuenta.id_cuenta,
                codigo_centro=codigo_centro,
            )
    except IntegrityError as error:
        raise ValidationError(
            {"codigo_centro": "La cuenta ya tiene habilitado este centro."}
        ) from error


def obtener_dimensiones_cuenta(cuenta, fecha_operacion):
    """Return active centers enabled for an account on an operational date."""
    cuenta = obtener_cuenta_persistida(cuenta)
    validar_vigencia_cuenta(cuenta, fecha_operacion)
    plan = _obtener_plan_vigente(cuenta.plan_id, fecha_operacion)
    codigos_habilitados = set(
        HabilitacionCuentaCentro.objects.filter(
            cuenta_id=cuenta.id_cuenta,
            plan_id=cuenta.plan_id,
            estado_registro="A",
        ).values_list("codigo_centro", flat=True)
    )
    centros = repositorio_centros.listar_centros(plan.codigo_empresa)
    codigos_validos = [
        centro.codigo_centro
        for centro in centros
        if centro.estado_registro == "A" and centro.codigo_centro in codigos_habilitados
    ]

    return cuenta, codigos_validos


def validar_centro_para_operacion(
    *,
    cuenta,
    codigo_centro,
    fecha_operacion,
    es_presupuesto=False,
):
    """Enforce required and optional center rules for expenses and budgets."""
    cuenta = obtener_cuenta_persistida(cuenta)
    validar_vigencia_cuenta(cuenta, fecha_operacion)
    plan = _obtener_plan_vigente(cuenta.plan_id, fecha_operacion)
    centro_obligatorio = (
        es_presupuesto or cuenta.presupuestable or cuenta.requiere_centro
    )

    if not codigo_centro:
        if centro_obligatorio:
            raise ValidationError(
                {"codigo_centro": "La operación requiere un centro habilitado."}
            )

        return None

    centro = repositorio_centros.obtener_centro(plan.codigo_empresa, codigo_centro)

    if centro is None:
        raise ValidationError(
            {"codigo_centro": "El centro no pertenece a la empresa de la cuenta."}
        )

    if centro.estado_registro != "A":
        raise ValidationError(
            {"codigo_centro": "El centro está inactivo para nuevas operaciones."}
        )

    habilitacion = HabilitacionCuentaCentro.objects.filter(
        cuenta_id=cuenta.id_cuenta,
        codigo_centro=codigo_centro,
        estado_registro="A",
    ).first()

    if habilitacion is None or str(habilitacion.plan_id) != str(cuenta.plan_id):
        raise ValidationError(
            {"codigo_centro": "El centro no está habilitado para esta cuenta."}
        )

    return centro


def _buscar_habilitacion(id_cuenta, codigo_centro):
    return (
        HabilitacionCuentaCentro.objects.select_for_update()
        .filter(
            cuenta_id=id_cuenta,
            codigo_centro=codigo_centro,
        )
        .first()
    )


def _obtener_plan_vigente(id_plan, fecha_operacion):
    try:
        plan = PlanContable.objects.get(pk=id_plan)
    except PlanContable.DoesNotExist as error:
        raise ValidationError({"id_plan": "El plan de la cuenta no existe."}) from error

    if plan.estado_registro != "A":
        raise ValidationError({"id_plan": "El plan de la cuenta debe estar activo."})

    if fecha_operacion < plan.fecha_inicio or (
        plan.fecha_fin is not None and fecha_operacion > plan.fecha_fin
    ):
        raise ValidationError(
            {"id_plan": "El plan no está vigente en la fecha de operación."}
        )

    return plan
