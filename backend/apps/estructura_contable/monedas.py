"""Validate the active PEN currency reference without creating a parallel master."""

from dataclasses import dataclass

from rest_framework.exceptions import ValidationError

MONEDA_ESENCIAL = "PEN"


class ErrorConsultaMoneda(Exception):
    """Signal that the external or shared currency catalog could not be queried."""


@dataclass(frozen=True)
class MonedaReferencia:
    """Represent a currency entry resolved from module III or a development stub."""

    codigo_moneda: str
    nombre: str
    simbolo: str
    estado: str
    simulada: bool = True


_CATALOGO_SIMULADO = {
    "PEN": MonedaReferencia(
        codigo_moneda="PEN",
        nombre="Sol",
        simbolo="S/",
        estado="A",
        simulada=True,
    )
}


def consultar_moneda(codigo_moneda):
    """Resolve a currency from the development stub until module III confirms its table.

    This adapter intentionally avoids creating a parallel currency table in 01C.
    When the integrator confirms the shared physical table (GZZ_MONEDA / F3Z_MONEDA),
    only this lookup needs to be connected to that source.
    """
    return _CATALOGO_SIMULADO.get(codigo_moneda)


def validar_moneda_presupuesto(codigo_moneda):
    """Ensure the requested currency is active PEN for the essential budget scope."""
    if codigo_moneda != MONEDA_ESENCIAL:
        raise ValidationError(
            {"codigo_moneda": ["Solo se admite la moneda PEN activa en este alcance."]}
        )

    moneda = consultar_moneda(codigo_moneda)

    if moneda is None or moneda.estado != "A":
        raise ValidationError(
            {"codigo_moneda": ["La moneda PEN debe encontrarse activa en el catálogo."]}
        )

    return moneda
