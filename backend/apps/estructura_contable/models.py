"""Define the accounting records owned by module 01C."""

import uuid

from django.db import models
from django.db.models import F, Q

PLAN_ACTIVO_POR_EMPRESA = "plan_activo_unico_por_empresa"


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
