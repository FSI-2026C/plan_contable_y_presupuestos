"""Persist cost centers in the shared consolidated table."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction

from .centros_costo import (
    CentroCostoReferencia,
    CentroDuplicadoError,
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


def _listar_centros_bloqueados(codigo_empresa):
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT {CAMPOS_CENTRO} FROM {TABLA_CENTROS} "
            'WHERE "EmpCod" = %s ORDER BY "CcoCod" FOR UPDATE',
            [codigo_empresa],
        )
        return [_referencia(fila) for fila in cursor.fetchall()]


def obtener_centro(codigo_empresa, codigo_centro, *, bloquear=False):
    bloqueo = " FOR UPDATE" if bloquear and connection.vendor == "postgresql" else ""
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT {CAMPOS_CENTRO} FROM {TABLA_CENTROS} "
            'WHERE "EmpCod" = %s AND "CcoCod" = %s' + bloqueo,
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
        estado_sql = getattr(error.__cause__, "sqlstate", None)

        if estado_sql == "23505":
            raise CentroDuplicadoError(
                {"codigo_centro": "Ya existe un centro con este código en la empresa."}
            ) from error

        if estado_sql == "23503":
            raise ValidationError(
                {"codigo_centro_padre": "Revise las referencias del centro."}
            ) from error

        raise

    if fila is None:
        raise CentroDuplicadoError(
            {"codigo_centro": "Ya existe un centro con este código en la empresa."}
        )

    return _referencia(fila)


def actualizar_centro_campos(codigo_empresa, codigo_centro, **cambios):
    with transaction.atomic():
        centros = _listar_centros_bloqueados(codigo_empresa)
        existente = next(
            (item for item in centros if item.codigo_centro == codigo_centro), None
        )

        if existente is None:
            return None

        actualizado = CentroCostoReferencia(
            codigo_empresa=codigo_empresa,
            codigo_centro=existente.codigo_centro,
            nombre_centro=cambios.get("nombre_centro", existente.nombre_centro),
            codigo_centro_padre=cambios.get(
                "codigo_centro_padre", existente.codigo_centro_padre
            ),
            estado_registro=cambios.get("estado_registro", existente.estado_registro),
        )

        validar_estado_centro(actualizado.estado_registro)
        validar_jerarquia(
            actualizado.codigo_empresa,
            actualizado.codigo_centro,
            actualizado.codigo_centro_padre,
            centros,
        )
        _validar_padre_activo(
            actualizado.codigo_empresa, actualizado.codigo_centro_padre, centros
        )

        with connection.cursor() as cursor:
            cursor.execute(
                f"UPDATE {TABLA_CENTROS} "
                'SET "CcoNom" = %s, "CcoPadCod" = %s, "CcoEstReg" = %s '
                'WHERE "EmpCod" = %s AND "CcoCod" = %s '
                f"RETURNING {CAMPOS_CENTRO}",
                [
                    actualizado.nombre_centro,
                    actualizado.codigo_centro_padre,
                    actualizado.estado_registro,
                    actualizado.codigo_empresa,
                    actualizado.codigo_centro,
                ],
            )
            fila = cursor.fetchone()

    return _referencia(fila) if fila else None


def actualizar_centro(centro):
    return actualizar_centro_campos(
        centro.codigo_empresa,
        centro.codigo_centro,
        nombre_centro=centro.nombre_centro,
        codigo_centro_padre=centro.codigo_centro_padre,
        estado_registro=centro.estado_registro,
    )


def _validar_padre_activo(codigo_empresa, codigo_padre, centros):
    if codigo_padre is None:
        return

    padre = next((item for item in centros if item.codigo_centro == codigo_padre), None)

    if padre is not None and padre.estado_registro != "A":
        raise ValidationError(
            {"codigo_centro_padre": "El centro padre debe estar activo."}
        )
