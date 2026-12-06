"""Persist cost centers in the shared consolidated table."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction

from .centros_costo import (
    CentroCostoReferencia,
    validar_codigo_centro,
    validar_codigo_unico,
    validar_estado_centro,
    validar_jerarquia,
)

TABLA_CENTROS = '"F1M_CENTRO_COSTO"'
CAMPOS_CENTRO = '"EmpCod", "CcoCod", "CcoNom", "CcoPadCod", "CcoEstReg"'


def _referencia(fila):
    return CentroCostoReferencia(
        codigo_empresa=fila[0],
        codigo_centro=fila[1],
        nombre_centro=fila[2],
        codigo_centro_padre=fila[3],
        estado_registro=fila[4],
    )


def listar_centros(codigo_empresa):
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT {CAMPOS_CENTRO} FROM {TABLA_CENTROS} "
            'WHERE "EmpCod" = %s ORDER BY "CcoCod"',
            [codigo_empresa],
        )
        return [_referencia(fila) for fila in cursor.fetchall()]


def obtener_centro(codigo_empresa, codigo_centro):
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT {CAMPOS_CENTRO} FROM {TABLA_CENTROS} "
            'WHERE "EmpCod" = %s AND "CcoCod" = %s',
            [codigo_empresa, codigo_centro],
        )
        fila = cursor.fetchone()

    return _referencia(fila) if fila else None


def guardar_centro(centro):
    centros = listar_centros(centro.codigo_empresa)
    validar_codigo_centro(centro.codigo_centro)
    validar_estado_centro(centro.estado_registro)
    validar_codigo_unico(centro.codigo_empresa, centro.codigo_centro, centros)
    validar_jerarquia(
        centro.codigo_empresa,
        centro.codigo_centro,
        centro.codigo_centro_padre,
        centros,
    )
    _validar_padre_activo(centro.codigo_empresa, centro.codigo_centro_padre, centros)

    try:
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute(
                f"INSERT INTO {TABLA_CENTROS} ({CAMPOS_CENTRO}) "
                "VALUES (%s, %s, %s, %s, %s) "
                'ON CONFLICT ("EmpCod", "CcoCod") DO NOTHING '
                f"RETURNING {CAMPOS_CENTRO}",
                [
                    centro.codigo_empresa,
                    centro.codigo_centro,
                    centro.nombre_centro,
                    centro.codigo_centro_padre,
                    centro.estado_registro,
                ],
            )
            fila = cursor.fetchone()
    except IntegrityError as error:
        raise ValidationError(
            {"codigo_centro": "Ya existe un centro con este código en la empresa."}
        ) from error

    if fila is None:
        raise ValidationError(
            {"codigo_centro": "Ya existe un centro con este código en la empresa."}
        )

    return _referencia(fila)


def actualizar_centro(centro):
    centros = listar_centros(centro.codigo_empresa)
    existente = next(
        (item for item in centros if item.codigo_centro == centro.codigo_centro), None
    )

    if existente is None:
        return None

    validar_estado_centro(centro.estado_registro)
    validar_jerarquia(
        centro.codigo_empresa,
        centro.codigo_centro,
        centro.codigo_centro_padre,
        centros,
    )
    _validar_padre_activo(centro.codigo_empresa, centro.codigo_centro_padre, centros)

    with connection.cursor() as cursor:
        cursor.execute(
            f"UPDATE {TABLA_CENTROS} "
            'SET "CcoNom" = %s, "CcoPadCod" = %s, "CcoEstReg" = %s '
            'WHERE "EmpCod" = %s AND "CcoCod" = %s '
            f"RETURNING {CAMPOS_CENTRO}",
            [
                centro.nombre_centro,
                centro.codigo_centro_padre,
                centro.estado_registro,
                centro.codigo_empresa,
                centro.codigo_centro,
            ],
        )
        fila = cursor.fetchone()

    return _referencia(fila) if fila else None


def _validar_padre_activo(codigo_empresa, codigo_padre, centros):
    if codigo_padre is None:
        return

    padre = next((item for item in centros if item.codigo_centro == codigo_padre), None)

    if padre is not None and padre.estado_registro != "A":
        raise ValidationError(
            {"codigo_centro_padre": "El centro padre debe estar activo."}
        )
