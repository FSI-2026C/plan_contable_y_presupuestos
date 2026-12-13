"""Validate account and cost center dimensions for operational dates."""

from dataclasses import dataclass
from datetime import date
from uuid import UUID

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from . import repositorio_centros
from .models import HabilitacionCuentaCentro, PlanContable


@dataclass(frozen=True)
class CuentaReferencia:
    """Provide the account fields needed by dimension rules."""

    id_cuenta: UUID
    id_plan: UUID
    estado_registro: str
    fecha_inicio: date
    fecha_fin: date | None = None
    imputable: bool = True
    requiere_centro: bool = False
    presupuestable: bool = False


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


def habilitar_centro(cuenta, codigo_centro, fecha_operacion):
    """Enable one active center for an account within its plan company."""
    validar_vigencia_cuenta(cuenta, fecha_operacion)
    plan = _obtener_plan_vigente(cuenta.id_plan, fecha_operacion)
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

                existente.plan_id = cuenta.id_plan
                existente.estado_registro = "A"
                existente.save(update_fields=["plan", "estado_registro"])
                return existente

            return HabilitacionCuentaCentro.objects.create(
                plan_id=cuenta.id_plan,
                id_cuenta=cuenta.id_cuenta,
                codigo_centro=codigo_centro,
            )
    except IntegrityError as error:
        raise ValidationError(
            {"codigo_centro": "La cuenta ya tiene habilitado este centro."}
        ) from error


def validar_centro_para_operacion(
    *,
    cuenta,
    codigo_centro,
    fecha_operacion,
    es_presupuesto=False,
):
    """Enforce required and optional center rules for expenses and budgets."""
    validar_vigencia_cuenta(cuenta, fecha_operacion)
    plan = _obtener_plan_vigente(cuenta.id_plan, fecha_operacion)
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
        id_cuenta=cuenta.id_cuenta,
        codigo_centro=codigo_centro,
        estado_registro="A",
    ).first()

    if habilitacion is None or str(habilitacion.plan_id) != str(cuenta.id_plan):
        raise ValidationError(
            {"codigo_centro": "El centro no está habilitado para esta cuenta."}
        )

    return centro


def _buscar_habilitacion(id_cuenta, codigo_centro):
    return (
        HabilitacionCuentaCentro.objects.select_for_update()
        .filter(
            id_cuenta=id_cuenta,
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
