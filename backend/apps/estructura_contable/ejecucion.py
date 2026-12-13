"""Consulta mensual de presupuesto, ejecución neta y diferencia en PEN."""

import logging
from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.core.exceptions import ValidationError
from django.db import DatabaseError, connection, transaction

from . import monedas, repositorio_centros
from .models import AsignacionMensual, CuentaContable, PlanContable, Presupuesto

logger = logging.getLogger(__name__)

CENTAVOS = Decimal("0.01")
CERO = Decimal("0.00")
ORIGEN_EJECUCION = "DATOS_DEMO_PRECARGADOS"
FUENTE_EJECUCION = "f2.f2t_asiento_cab / f2.f2t_asiento_det"

_FILTRO_EJECUCION_F2 = (
    "FROM f2.f2t_asiento_cab c "
    "JOIN f2.f2t_asiento_det d ON d.detasiid = c.asiid "
    "WHERE c.empcod = %s "
    "AND c.placod = %s "
    "AND d.cuecod = %s "
    "AND d.ccocod = %s "
    "AND EXTRACT(YEAR FROM c.asifec) = %s "
    "AND EXTRACT(MONTH FROM c.asifec) = %s "
    "AND c.asiest = 'CONTABILIZADO'"
)
_SQL_EJECUCION_DEUDORA = (
    "SELECT COALESCE(SUM(COALESCE(d.detdeb, 0) - COALESCE(d.dethab, 0)), 0), COUNT(*) "
    + _FILTRO_EJECUCION_F2
)
_SQL_EJECUCION_ACREEDORA = (
    "SELECT COALESCE(SUM(COALESCE(d.dethab, 0) - COALESCE(d.detdeb, 0)), 0), COUNT(*) "
    + _FILTRO_EJECUCION_F2
)


class ErrorEjecucion(Exception):
    """Error de dominio de la consulta de ejecución mensual."""

    def __init__(self, estado, codigo, mensaje, campos=None):
        super().__init__(mensaje)
        self.estado = estado
        self.codigo = codigo
        self.mensaje = mensaje
        self.campos = campos or {}


@dataclass(frozen=True)
class ResultadoEjecucionMensual:
    """Resumen mensual exacto de presupuesto, ejecución neta y diferencia."""

    codigo_empresa: str
    id_plan: UUID
    codigo_plan: str
    id_presupuesto: UUID
    codigo_presupuesto: str
    anio: int
    mes: int
    codigo_moneda: str
    simbolo_moneda: str
    id_cuenta: UUID
    codigo_cuenta: str
    nombre_cuenta: str
    naturaleza: str
    codigo_centro: str
    nombre_centro: str
    tiene_asignacion: bool
    presupuestado: Decimal
    ejecutado: Decimal
    diferencia: Decimal
    cantidad_movimientos: int
    origen_ejecucion: str = ORIGEN_EJECUCION
    fuente_ejecucion: str = FUENTE_EJECUCION
    informativa: bool = True


def _validar_periodo(anio, mes):
    errores = {}
    if isinstance(anio, bool) or not isinstance(anio, int) or not 2000 <= anio <= 2100:
        errores["anio"] = ["Use un año entero entre 2000 y 2100."]
    if isinstance(mes, bool) or not isinstance(mes, int) or not 1 <= mes <= 12:
        errores["mes"] = ["Use un mes entero entre 1 y 12."]
    if errores:
        raise ValidationError(errores)


def _consultar_ejecucion_f2(
    *,
    codigo_empresa,
    codigo_plan,
    codigo_cuenta,
    naturaleza,
    codigo_centro,
    anio,
    mes,
):
    sql = _SQL_EJECUCION_DEUDORA if naturaleza == "D" else _SQL_EJECUCION_ACREEDORA
    parametros = [
        codigo_empresa,
        codigo_plan,
        codigo_cuenta,
        codigo_centro,
        anio,
        mes,
    ]
    try:
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute(sql, parametros)
            fila = cursor.fetchone()
    except DatabaseError as error:
        logger.exception("Execution source %s could not be queried", FUENTE_EJECUCION)
        raise ErrorEjecucion(
            503,
            "EJECUCION_NO_DISPONIBLE",
            "La fuente de ejecución mensual no está disponible en la base de datos.",
        ) from error

    monto_bruto = fila[0] if fila and fila[0] is not None else CERO
    cantidad = int(fila[1]) if fila and fila[1] is not None else 0
    return Decimal(monto_bruto).quantize(CENTAVOS), cantidad


def consultar_ejecucion_mensual(
    *,
    codigo_empresa,
    id_plan,
    id_cuenta,
    codigo_centro,
    anio,
    mes,
):
    """Calcula presupuesto, ejecución neta (f2) y diferencia exacta para un mes."""
    _validar_periodo(anio, mes)
    codigo_centro_limpio = (
        codigo_centro.strip() if isinstance(codigo_centro, str) else ""
    )
    if not codigo_centro_limpio:
        raise ValidationError(
            {"codigo_centro": ["El código del centro de costo es obligatorio."]}
        )

    plan = PlanContable.objects.filter(
        pk=id_plan, codigo_empresa=codigo_empresa
    ).first()
    if plan is None:
        raise ErrorEjecucion(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "No se encontró el plan contable en esta empresa.",
        )

    cuenta = CuentaContable.objects.filter(pk=id_cuenta, plan=plan).first()
    if cuenta is None:
        raise ErrorEjecucion(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "No se encontró la cuenta contable en este plan.",
        )

    centro = repositorio_centros.obtener_centro(codigo_empresa, codigo_centro_limpio)
    if centro is None:
        raise ErrorEjecucion(
            404,
            "CENTRO_NO_ENCONTRADO",
            "No se encontró el centro de costo en esta empresa.",
        )

    presupuesto = Presupuesto.objects.filter(
        plan=plan, anio=anio, estado_presupuesto="APR"
    ).first()
    if presupuesto is None:
        raise ErrorEjecucion(
            404,
            "PRESUPUESTO_NO_ENCONTRADO",
            "No existe un presupuesto aprobado para el plan y año indicados.",
        )

    moneda = monedas.validar_moneda_presupuesto(presupuesto.codigo_moneda)

    asignacion = AsignacionMensual.objects.filter(
        techo__presupuesto=presupuesto,
        techo__codigo_centro=centro.codigo_centro,
        cuenta=cuenta,
        mes=mes,
    ).first()
    if asignacion is not None:
        presupuestado = Decimal(asignacion.importe).quantize(CENTAVOS)
        tiene_asignacion = True
    else:
        presupuestado = CERO
        tiene_asignacion = False

    ejecutado, cantidad_movimientos = _consultar_ejecucion_f2(
        codigo_empresa=codigo_empresa,
        codigo_plan=plan.codigo_plan,
        codigo_cuenta=cuenta.codigo_cuenta,
        naturaleza=cuenta.naturaleza,
        codigo_centro=centro.codigo_centro,
        anio=anio,
        mes=mes,
    )
    diferencia = (presupuestado - ejecutado).quantize(CENTAVOS)

    return ResultadoEjecucionMensual(
        codigo_empresa=codigo_empresa,
        id_plan=plan.id_plan,
        codigo_plan=plan.codigo_plan,
        id_presupuesto=presupuesto.id_presupuesto,
        codigo_presupuesto=presupuesto.codigo_presupuesto,
        anio=anio,
        mes=mes,
        codigo_moneda=moneda.codigo_moneda,
        simbolo_moneda=moneda.simbolo,
        id_cuenta=cuenta.id_cuenta,
        codigo_cuenta=cuenta.codigo_cuenta,
        nombre_cuenta=cuenta.nombre_cuenta,
        naturaleza=cuenta.naturaleza,
        codigo_centro=centro.codigo_centro,
        nombre_centro=centro.nombre_centro,
        tiene_asignacion=tiene_asignacion,
        presupuestado=presupuestado,
        ejecutado=ejecutado,
        diferencia=diferencia,
        cantidad_movimientos=cantidad_movimientos,
    )
