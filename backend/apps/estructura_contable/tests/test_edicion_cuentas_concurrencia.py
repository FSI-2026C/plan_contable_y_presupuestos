"""Ediciones parciales concurrentes en PostgreSQL."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from django.db import connections
from django.test import TransactionTestCase

from apps.estructura_contable.cuentas import crear_cuenta, modificar_cuenta
from apps.estructura_contable.models import EventoAuditoria, NodoPcge

from .test_cuentas import datos_cuenta, preparar_plan


class EdicionCuentaConcurrenciaTests(TransactionTestCase):
    def test_ediciones_parciales_simultaneas_conservan_ambos_cambios(self):
        plan = preparar_plan()
        NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")
        cuenta = crear_cuenta(**datos_cuenta(plan))
        limite = plan.fecha_inicio + timedelta(days=30)
        barrera = Barrier(2)

        def editar(cambios):
            connections.close_all()
            try:
                barrera.wait(timeout=10)
                modificar_cuenta(
                    codigo_empresa=plan.codigo_empresa,
                    id_plan=plan.pk,
                    id_cuenta=cuenta.pk,
                    codigo_usuario="USR-01",
                    cambios=cambios,
                )
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            list(
                ejecutor.map(
                    editar, [{"nombre_cuenta": "Nómina"}, {"fecha_fin": limite}]
                )
            )

        cuenta.refresh_from_db()
        self.assertEqual(cuenta.nombre_cuenta, "Nómina")
        self.assertEqual(cuenta.fecha_fin, limite)
        self.assertEqual(
            EventoAuditoria.objects.filter(identificador_registro=cuenta.pk).count(), 3
        )
        self.assertEqual(
            EventoAuditoria.objects.filter(
                identificador_registro=cuenta.pk, accion="ACTUALIZAR"
            ).count(),
            2,
        )
