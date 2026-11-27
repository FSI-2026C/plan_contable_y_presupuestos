"""Create the initial 01C plan for an existing test company."""

from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.estructura_contable.models import PlanContable
from apps.portal_comun.models import EmpresaComun


class Command(BaseCommand):
    help = "Prepara el plan GENERAL para una empresa de prueba activa."

    def add_arguments(self, parser):
        parser.add_argument("codigo_empresa")

    @transaction.atomic
    def handle(self, *args, **options):
        codigo = options["codigo_empresa"]
        empresa = (
            EmpresaComun.objects.select_for_update()
            .filter(codigo_empresa=codigo, empresa_prueba="S", estado_registro="A")
            .first()
        )

        if empresa is None:
            raise CommandError("Indique el código de una empresa de prueba activa.")

        plan, creado = PlanContable.objects.get_or_create(
            codigo_empresa=empresa.codigo_empresa,
            codigo_plan="GENERAL",
            defaults={
                "codigo_tipo_plan": "01",
                "nombre_plan": "Plan contable de demostración",
                "fecha_inicio": date(2026, 1, 1),
            },
        )
        estado = "creado" if creado else "existente"
        self.stdout.write(f"Plan {estado} ({plan.id_plan}).")
