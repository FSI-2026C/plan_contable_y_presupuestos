"""Define the accounting records owned by module 01C."""

import uuid
from decimal import Decimal

from django.core.validators import RegexValidator
from django.db import models
from django.db.models import F, Q

PLAN_ACTIVO_POR_EMPRESA = "plan_activo_unico_por_empresa"
PRESUPUESTO_PLAN_CODIGO_UNICO = "presupuesto_plan_codigo_unico"
PRESUPUESTO_PLAN_ANIO_VERSION_UNICO = "presupuesto_plan_anio_version_unico"
PRESUPUESTO_APROBADO_UNICO = "presupuesto_aprobado_unico_por_plan_anio"
ESTADOS_PRESUPUESTO = ("BOR", "APR", "ANU")


class PlanContable(models.Model):
    id_plan = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    codigo_empresa = models.CharField(max_length=64)
    codigo_plan = models.CharField(max_length=24)
    codigo_tipo_plan = models.CharField(max_length=2)
    nombre_plan = models.CharField(max_length=150)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        ordering = ["codigo_plan"]
        constraints = [
            models.UniqueConstraint(
                fields=["codigo_empresa", "codigo_plan"],
                name="plan_empresa_codigo_unico",
            ),
            models.UniqueConstraint(
                fields=["codigo_empresa"],
                condition=Q(estado_registro="A"),
                name=PLAN_ACTIVO_POR_EMPRESA,
            ),
            models.CheckConstraint(
                condition=Q(estado_registro__in=["A", "I"]), name="plan_estado_valido"
            ),
            models.CheckConstraint(
                condition=Q(fecha_fin__isnull=True)
                | Q(fecha_fin__gte=F("fecha_inicio")),
                name="plan_vigencia_valida",
            ),
        ]


class Presupuesto(models.Model):
    id_presupuesto = models.UUIDField(
        primary_key=True, default=uuid.uuid4, editable=False
    )
    plan = models.ForeignKey(
        PlanContable,
        on_delete=models.PROTECT,
        related_name="presupuestos",
        db_column="id_plan",
    )
    codigo_presupuesto = models.CharField(max_length=24)
    nombre_presupuesto = models.CharField(max_length=150, blank=True, default="")
    anio = models.PositiveSmallIntegerField()
    version = models.PositiveSmallIntegerField(default=1)
    codigo_moneda = models.CharField(max_length=3, default="PEN")
    estado_presupuesto = models.CharField(max_length=3, default="BOR")
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-anio", "-version", "codigo_presupuesto"]
        constraints = [
            models.UniqueConstraint(
                fields=["plan", "codigo_presupuesto"],
                name=PRESUPUESTO_PLAN_CODIGO_UNICO,
            ),
            models.UniqueConstraint(
                fields=["plan", "anio", "version"],
                name=PRESUPUESTO_PLAN_ANIO_VERSION_UNICO,
            ),
            models.UniqueConstraint(
                fields=["plan", "anio"],
                condition=Q(estado_presupuesto="APR"),
                name=PRESUPUESTO_APROBADO_UNICO,
            ),
            models.CheckConstraint(
                condition=Q(estado_presupuesto__in=list(ESTADOS_PRESUPUESTO)),
                name="presupuesto_estado_valido",
            ),
            models.CheckConstraint(
                condition=Q(anio__gte=2000, anio__lte=2100),
                name="presupuesto_anio_valido",
            ),
            models.CheckConstraint(
                condition=Q(version__gte=1),
                name="presupuesto_version_valida",
            ),
        ]


class NodoPcge(models.Model):
    """Referencia PCGE versionada, separada del detalle de cada empresa."""

    codigo_pcge = models.CharField(
        primary_key=True,
        max_length=5,
        validators=[RegexValidator(r"\A[0-9]{1,5}\Z")],
    )
    descripcion = models.CharField(max_length=150)
    padre = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT)

    class Meta:
        db_table = "F1M_PCGE"
        ordering = ["codigo_pcge"]
        constraints = [
            models.CheckConstraint(
                condition=Q(codigo_pcge__regex=r"\A[0-9]{1,5}\Z"),
                name="pcge_codigo_numerico",
            ),
        ]


class CuentaContable(models.Model):
    """Cuenta empresarial agrupadora o imputable de un plan contable."""

    id_cuenta = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plan = models.ForeignKey(
        PlanContable, on_delete=models.PROTECT, db_column="id_plan"
    )
    codigo_cuenta = models.CharField(
        max_length=24, validators=[RegexValidator(r"\A[0-9]{1,24}\Z")]
    )
    nombre_cuenta = models.CharField(max_length=150)
    nodo_pcge = models.ForeignKey(
        NodoPcge, on_delete=models.PROTECT, db_column="codigo_pcge"
    )
    padre = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT)
    naturaleza = models.CharField(
        max_length=1, choices=[("D", "Deudora"), ("A", "Acreedora")]
    )
    imputable = models.BooleanField(default=True)
    requiere_centro = models.BooleanField(default=False)
    presupuestable = models.BooleanField(default=False)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        db_table = "F1M_CUENTA_CONT"
        ordering = ["codigo_cuenta"]
        constraints = [
            models.UniqueConstraint(
                fields=["plan", "codigo_cuenta"], name="cuenta_plan_codigo_unico"
            ),
            models.CheckConstraint(
                condition=Q(codigo_cuenta__regex=r"\A[0-9]{1,24}\Z"),
                name="cuenta_codigo_numerico",
            ),
            models.CheckConstraint(
                condition=Q(estado_registro__in=["A", "I"]), name="cuenta_estado_valido"
            ),
            models.CheckConstraint(
                condition=Q(naturaleza__in=["D", "A"]), name="cuenta_naturaleza_valida"
            ),
            models.CheckConstraint(
                condition=Q(fecha_fin__isnull=True)
                | Q(fecha_fin__gte=F("fecha_inicio")),
                name="cuenta_vigencia_valida",
            ),
            models.CheckConstraint(
                condition=Q(imputable=True)
                | Q(requiere_centro=False, presupuestable=False),
                name="cuenta_agrupadora_sin_imputacion",
            ),
        ]


class HabilitacionCuentaCentro(models.Model):
    id_habilitacion = models.UUIDField(
        primary_key=True, default=uuid.uuid4, editable=False
    )
    plan = models.ForeignKey(
        PlanContable,
        on_delete=models.PROTECT,
        related_name="habilitaciones_centro",
        db_column="id_plan",
    )
    cuenta = models.ForeignKey(
        CuentaContable, on_delete=models.PROTECT, db_column="id_cuenta"
    )
    codigo_centro = models.CharField(max_length=24)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        ordering = ["cuenta_id", "codigo_centro"]
        db_table = "F1M_CUENTA_CENTRO"
        constraints = [
            models.UniqueConstraint(
                fields=["cuenta", "codigo_centro"],
                name="cuenta_centro_unica",
            ),
            models.CheckConstraint(
                condition=Q(estado_registro__in=["A", "I"]),
                name="cuenta_centro_estado_valido",
            ),
        ]


class TechoPresupuesto(models.Model):
    """Limite anual de un centro dentro de una version de presupuesto."""

    id_techo = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    presupuesto = models.ForeignKey(
        Presupuesto,
        on_delete=models.PROTECT,
        related_name="techos",
        db_column="id_presupuesto",
        db_index=False,
    )
    codigo_centro = models.CharField(max_length=24)
    importe_anual = models.DecimalField(max_digits=18, decimal_places=2)

    class Meta:
        db_table = "F1T_TECHO_PRES"
        ordering = ["codigo_centro"]
        constraints = [
            models.UniqueConstraint(
                fields=["presupuesto", "codigo_centro"],
                name="techo_presupuesto_centro_unico",
            ),
            models.CheckConstraint(
                condition=Q(
                    importe_anual__gte=0, importe_anual__lt=Decimal("10000000000000000")
                ),
                name="techo_importe_valido",
            ),
        ]


class AsignacionMensual(models.Model):
    """Importe absoluto por cuenta y mes del techo, nunca un incremento."""

    id_asignacion = models.UUIDField(
        primary_key=True, default=uuid.uuid4, editable=False
    )
    techo = models.ForeignKey(
        TechoPresupuesto,
        on_delete=models.PROTECT,
        related_name="asignaciones",
        db_column="id_techo",
        db_index=False,
    )
    cuenta = models.ForeignKey(
        CuentaContable, on_delete=models.PROTECT, db_column="id_cuenta"
    )
    mes = models.PositiveSmallIntegerField()
    importe = models.DecimalField(max_digits=18, decimal_places=2)

    class Meta:
        db_table = "F1T_PRESUPUESTO_DET"
        ordering = ["cuenta__codigo_cuenta", "mes"]
        constraints = [
            models.UniqueConstraint(
                fields=["techo", "cuenta", "mes"],
                name="asignacion_techo_cuenta_mes_unica",
            ),
            models.CheckConstraint(
                condition=Q(mes__gte=1, mes__lte=12), name="asignacion_mes_valido"
            ),
            models.CheckConstraint(
                condition=Q(importe__gte=0, importe__lt=Decimal("10000000000000000")),
                name="asignacion_importe_valido",
            ),
        ]


class EventoAuditoria(models.Model):
    """Registro local de cambios sin credenciales ni FK al maestro externo."""

    id_evento = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    entidad = models.CharField(max_length=48)
    identificador_registro = models.UUIDField()
    accion = models.CharField(max_length=24)
    codigo_usuario = models.CharField(max_length=64)
    creado_en = models.DateTimeField(auto_now_add=True)
    motivo = models.TextField(blank=True, default="")
    cambios = models.JSONField(default=dict)

    class Meta:
        db_table = "F1T_AUDITORIA"
        ordering = ["creado_en", "id_evento"]
