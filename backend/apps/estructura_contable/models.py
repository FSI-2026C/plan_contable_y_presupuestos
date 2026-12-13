"""Define the accounting records owned by module 01C."""

import uuid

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


class HabilitacionCuentaCentro(models.Model):
    id_habilitacion = models.UUIDField(
        primary_key=True, default=uuid.uuid4, editable=False
    )
    plan = models.ForeignKey(
        PlanContable,
        on_delete=models.PROTECT,
        related_name="habilitaciones_centro",
        db_column="id_plan",
        db_constraint=False,
    )
    id_cuenta = models.UUIDField()
    codigo_centro = models.CharField(max_length=24)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        ordering = ["id_cuenta", "codigo_centro"]
        db_table = '"F1M_CUENTA_CENTRO"'
        constraints = [
            models.UniqueConstraint(
                fields=["id_cuenta", "codigo_centro"],
                name="cuenta_centro_unica",
            ),
            models.CheckConstraint(
                condition=Q(estado_registro__in=["A", "I"]),
                name="cuenta_centro_estado_valido",
            ),
        ]
