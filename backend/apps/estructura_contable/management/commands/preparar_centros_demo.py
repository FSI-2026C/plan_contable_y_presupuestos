"""Create the initial centers used by the accounting demonstration."""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.estructura_contable.centros_costo import CentroCostoReferencia
from apps.estructura_contable.repositorio_centros import (
    guardar_centro,
    obtener_centro,
)
from apps.portal_comun.models import EmpresaComun

CENTROS_DEMO = (
    ("ADM", "Administración"),
    ("VEN", "Ventas"),
    ("LOG", "Logística"),
)


class Command(BaseCommand):
    help = "Prepara ADM, VEN y LOG en una empresa de prueba activa sin duplicarlos."

    def add_arguments(self, parser):
        parser.add_argument("--codigo-empresa", required=True)

    @transaction.atomic
    def handle(self, *args, **options):
        codigo_empresa = options["codigo_empresa"]
        empresa = (
            EmpresaComun.objects.select_for_update()
            .filter(
                codigo_empresa=codigo_empresa,
                empresa_prueba="S",
                estado_registro="A",
            )
            .first()
        )

        if empresa is None:
            raise CommandError("Indique el código de una empresa de prueba activa.")

        for codigo_centro, nombre_centro in CENTROS_DEMO:
            existente = obtener_centro(empresa.codigo_empresa, codigo_centro)

            if existente is not None:
                self.stdout.write(f"{codigo_centro}: ya existe; se conserva.")
                continue

            guardar_centro(
                CentroCostoReferencia(
                    codigo_empresa=empresa.codigo_empresa,
                    codigo_centro=codigo_centro,
                    nombre_centro=nombre_centro,
                )
            )
            self.stdout.write(f"{codigo_centro}: creado.")
