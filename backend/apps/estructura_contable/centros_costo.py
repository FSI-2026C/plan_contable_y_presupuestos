"""Validate stable business rules for cost centers."""

from dataclasses import dataclass

from django.core.exceptions import ValidationError


class CentroDuplicadoError(ValidationError):
    """Signal that a cost center code already exists in the company."""


@dataclass(frozen=True)
class CentroCostoReferencia:
    """Represent the fields needed to validate a center hierarchy."""

    codigo_empresa: str
    codigo_centro: str
    codigo_centro_padre: str | None = None
    nombre_centro: str = ""
    estado_registro: str = "A"


def validar_codigo_centro(codigo_centro):
    """Reject empty center codes and codes longer than the shared contract allows."""
    if not codigo_centro or not codigo_centro.strip():
        raise ValidationError({"codigo_centro": "El código del centro es obligatorio."})

    if "/" in codigo_centro:
        raise ValidationError(
            {"codigo_centro": "El código del centro no puede contener '/'."}
        )

    if len(codigo_centro) > 24:
        raise ValidationError(
            {"codigo_centro": "El código del centro no puede superar 24 caracteres."}
        )


def validar_estado_centro(estado_registro):
    """Allow only the agreed active and inactive states."""
    if estado_registro not in {"A", "I"}:
        raise ValidationError(
            {"estado_registro": "El estado debe ser A (activo) o I (inactivo)."}
        )


def validar_codigo_unico(codigo_empresa, codigo_centro, centros_existentes):
    """Ensure a center code is unique within its company."""
    duplicado = any(
        centro.codigo_empresa == codigo_empresa
        and centro.codigo_centro == codigo_centro
        for centro in centros_existentes
    )

    if duplicado:
        raise CentroDuplicadoError(
            {"codigo_centro": "Ya existe un centro con este código en la empresa."}
        )


def validar_jerarquia(codigo_empresa, codigo_centro, codigo_padre, centros_existentes):
    """Ensure the parent belongs to the same company and does not create a cycle."""
    if codigo_padre is None:
        return

    centros = {
        (centro.codigo_empresa, centro.codigo_centro): centro
        for centro in centros_existentes
    }
    padre = centros.get((codigo_empresa, codigo_padre))

    if padre is None:
        raise ValidationError(
            {
                "codigo_centro_padre": (
                    "El centro padre debe existir en la misma empresa."
                )
            }
        )

    visitados = set()
    codigo_actual = codigo_padre

    while codigo_actual is not None:
        clave_actual = (codigo_empresa, codigo_actual)

        if codigo_actual == codigo_centro or clave_actual in visitados:
            raise ValidationError(
                {
                    "codigo_centro_padre": (
                        "La jerarquía de centros no puede tener ciclos."
                    )
                }
            )

        visitados.add(clave_actual)
        centro_actual = centros.get(clave_actual)

        if centro_actual is None:
            break

        codigo_actual = centro_actual.codigo_centro_padre
