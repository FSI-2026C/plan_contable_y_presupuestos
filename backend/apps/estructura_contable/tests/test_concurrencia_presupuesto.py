"""Check the PostgreSQL invariant for concurrent budget approvals."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Barrier

from django.db import IntegrityError, connections, transaction
from django.test import TransactionTestCase

from apps.estructura_contable.models import PlanContable, Presupuesto


class AprobacionPresupuestoConcurrenciaTests(TransactionTestCase):
    def test_dos_aprobaciones_simultaneas_dejan_un_solo_aprobado(self):
        plan = PlanContable.objects.create(
            codigo_empresa="EMP-APR-CONCURRENTE",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )
        borradores = [
            Presupuesto.objects.create(
                plan=plan,
                codigo_presupuesto=f"PRE-2026-V{version}",
                anio=2026,
                version=version,
            )
            for version in (1, 2)
        ]
        barrera = Barrier(2)

        def aprobar(id_presupuesto):
            connections.close_all()
            barrera.wait(timeout=10)
            try:
                with transaction.atomic():
                    Presupuesto.objects.filter(pk=id_presupuesto).update(
                        estado_presupuesto="APR"
                    )
                return "aprobado"
            except IntegrityError:
                return "conflicto"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            resultados = list(
                ejecutor.map(lambda presupuesto: aprobar(presupuesto.pk), borradores)
            )

        self.assertCountEqual(resultados, ["aprobado", "conflicto"])
        self.assertEqual(
            Presupuesto.objects.filter(
                plan=plan,
                anio=2026,
                estado_presupuesto="APR",
            ).count(),
            1,
        )
