"""Validate the business data of a monthly budget allocation."""

from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import DecimalValidator

from .dimensiones import obtener_cuenta_persistida, validar_centro_para_operacion

BASES_PRESUPUESTALES = frozenset({"6211", "6352", "6361"})
VALIDAR_IMPORTE = DecimalValidator(max_digits=18, decimal_places=2)


def validar_asignacion_mensual(
    *,
    cuenta,
    codigo_centro,
    fecha_operacion,
    mes,
    importe,
    codigo_base_pcge,
    tiene_detalle_empresarial,
):
    """Check account, center, month, amount, and essential expense detail."""
    cuenta = obtener_cuenta_persistida(cuenta)
    if not cuenta.presupuestable:
        raise ValidationError(
            {"id_cuenta": "La cuenta no esta habilitada para presupuesto."}
        )
    if codigo_base_pcge != cuenta.nodo_pcge_id or tiene_detalle_empresarial != (
        len(cuenta.codigo_cuenta) > len(cuenta.nodo_pcge_id)
    ):
        raise ValidationError(
            {"id_cuenta": "PCGE y detalle deben coincidir con la cuenta guardada."}
        )
    if isinstance(mes, bool) or not isinstance(mes, int) or not 1 <= mes <= 12:
        raise ValidationError({"mes": "El mes debe ser un entero entre 1 y 12."})

    if not isinstance(importe, Decimal):
        raise ValidationError({"importe": "El importe debe ser un decimal exacto."})

    try:
        VALIDAR_IMPORTE(importe)
    except ValidationError as error:
        raise ValidationError(
            {"importe": "Use hasta 16 dígitos enteros y 2 decimales."}
        ) from error

    if importe < 0:
        raise ValidationError({"importe": "El importe no puede ser negativo."})

    if codigo_base_pcge not in BASES_PRESUPUESTALES:
        raise ValidationError(
            {"id_cuenta": "La cuenta no pertenece a una base presupuestal habilitada."}
        )

    if not tiene_detalle_empresarial:
        raise ValidationError(
            {"id_cuenta": "La base presupuestal requiere detalle empresarial."}
        )

    return validar_centro_para_operacion(
        cuenta=cuenta,
        codigo_centro=codigo_centro,
        fecha_operacion=fecha_operacion,
        es_presupuesto=True,
    )
