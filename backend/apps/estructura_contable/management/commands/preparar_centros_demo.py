"""Create the initial centers used by the accounting demonstration."""

from django.core.management.base import BaseCommand

from apps.estructura_contable.centros_costo import CentroCostoReferencia
from apps.estructura_contable.repositorio_centros import (
    guardar_centro,
    obtener_centro,
)

CENTROS_DEMO = (
    ("ADM", "Administración"),
    ("VEN", "Ventas"),
    ("LOG", "Logística"),
)


class Command(BaseCommand):
    help = "Prepara ADM, VEN y LOG en una empresa existente sin duplicarlos."

    def add_arguments(self, parser):
        parser.add_argument("--codigo-empresa", required=True)

    def handle(self, *args, **options):
        codigo_empresa = options["codigo_empresa"]

        for codigo_centro, nombre_centro in CENTROS_DEMO:
            existente = obtener_centro(codigo_empresa, codigo_centro)

            if existente is not None:
                self.stdout.write(f"{codigo_centro}: ya existe; se conserva.")
                continue

            guardar_centro(
                CentroCostoReferencia(
                    codigo_empresa=codigo_empresa,
                    codigo_centro=codigo_centro,
                    nombre_centro=nombre_centro,
                )
            )
            self.stdout.write(f"{codigo_centro}: creado.")
