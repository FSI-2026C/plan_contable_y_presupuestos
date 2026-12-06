"""Verify plan constraints in PostgreSQL."""

from datetime import date

from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.estructura_contable.models import PLAN_ACTIVO_POR_EMPRESA, PlanContable


class PlanContableTests(TestCase):
    def crear_plan(self, codigo_empresa, codigo_plan, estado_registro="A"):
        return PlanContable.objects.create(
            codigo_empresa=codigo_empresa,
            codigo_plan=codigo_plan,
            codigo_tipo_plan="01",
            nombre_plan=codigo_plan,
            fecha_inicio=date(2026, 1, 1),
            estado_registro=estado_registro,
        )

    def test_un_plan_activo_por_empresa_conserva_los_historicos(self):
        activo = self.crear_plan("EMP-01", "GENERAL")
        historico = self.crear_plan("EMP-01", "HISTORICO", "I")
        self.crear_plan("EMP-01", "HISTORICO-2", "I")
        self.crear_plan("EMP-02", "GENERAL")

        with self.assertRaises(IntegrityError) as error, transaction.atomic():
            self.crear_plan("EMP-01", "OTRO")

        self.assertEqual(
            error.exception.__cause__.diag.constraint_name,
            PLAN_ACTIVO_POR_EMPRESA,
        )

        with self.assertRaises(IntegrityError), transaction.atomic():
            PlanContable.objects.filter(pk=historico.pk).update(estado_registro="A")

        activo.estado_registro = "I"
        activo.save(update_fields=["estado_registro"])
        historico.estado_registro = "A"
        historico.save(update_fields=["estado_registro"])

        self.assertEqual(
            list(
                PlanContable.objects.filter(codigo_empresa="EMP-01").values_list(
                    "codigo_plan", "estado_registro"
                )
            ),
            [("GENERAL", "I"), ("HISTORICO", "A"), ("HISTORICO-2", "I")],
        )
