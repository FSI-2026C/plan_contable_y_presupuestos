"""Carga controlada e idempotente del subconjunto PCGE y datos de demostración."""

import csv
from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.estructura_contable.models import PlanContable
from apps.portal_comun.models import EmpresaComun

NODOS_PCGE_DEMO = (
    # Nivel 1: Elementos
    {
        "codigo": "1",
        "nombre": "ACTIVO DISPONIBLE Y EXIGIBLE",
        "nivel": 1,
        "padre": None,
    },
    {"codigo": "6", "nombre": "GASTOS POR NATURALEZA", "nivel": 1, "padre": None},
    # Nivel 2: Cuentas
    {
        "codigo": "10",
        "nombre": "EFECTIVO Y EQUIVALENTES DE EFECTIVO",
        "nivel": 2,
        "padre": "1",
    },
    {
        "codigo": "62",
        "nombre": "GASTOS DE PERSONAL Y DIRECTORES",
        "nivel": 2,
        "padre": "6",
    },
    {
        "codigo": "63",
        "nombre": "GASTOS DE SERVICIOS PRESTADOS POR TERCEROS",
        "nivel": 2,
        "padre": "6",
    },
    # Nivel 3: Subcuentas
    {
        "codigo": "104",
        "nombre": "Cuentas corrientes en instituciones financieras",
        "nivel": 3,
        "padre": "10",
    },
    {"codigo": "621", "nombre": "Remuneraciones", "nivel": 3, "padre": "62"},
    {"codigo": "635", "nombre": "Alquileres", "nivel": 3, "padre": "63"},
    {"codigo": "636", "nombre": "Servicios básicos", "nivel": 3, "padre": "63"},
    # Nivel 4: Divisionarias base requeridas
    {
        "codigo": "1041",
        "nombre": "Cuentas corrientes operativas",
        "nivel": 4,
        "padre": "104",
    },
    {"codigo": "6211", "nombre": "Sueldos y salarios", "nivel": 4, "padre": "621"},
    {"codigo": "6352", "nombre": "Edificaciones", "nivel": 4, "padre": "635"},
    {"codigo": "6361", "nombre": "Energía eléctrica", "nivel": 4, "padre": "636"},
)

CUENTAS_DEMO = (
    {
        "codigo": "6211001",
        "nombre": "Sueldos del personal",
        "base_pcge": "6211",
        "presupuestable": True,
    },
    {
        "codigo": "6352001",
        "nombre": "Arrendamiento de locales",
        "base_pcge": "6352",
        "presupuestable": True,
    },
    {
        "codigo": "6361001",
        "nombre": "Consumo eléctrico",
        "base_pcge": "6361",
        "presupuestable": True,
    },
    {
        "codigo": "1041001",
        "nombre": "Banca operativa",
        "base_pcge": "1041",
        "presupuestable": False,
    },
)


def obtener_ruta_catalogo_pcge() -> Path:
    """Devuelve la ruta oficial del catálogo PCGE semilla."""
    return (
        Path(settings.BASE_DIR).parent
        / "documentacion"
        / "datos"
        / "catalogo_inicial_pcge.csv"
    )


def validar_subconjunto_catalogo_pcge(ruta_csv: Path | None = None) -> dict[str, dict]:
    """Valida que los nodos base requeridos existan en catalogo_inicial_pcge.csv."""
    archivo = ruta_csv or obtener_ruta_catalogo_pcge()
    if not archivo.exists():
        raise CommandError(f"No se encontró el catálogo PCGE en {archivo}.")

    with archivo.open(encoding="utf-8-sig", newline="") as manejador:
        filas = {
            fila["codigo_pcge"].strip(): fila
            for fila in csv.DictReader(manejador)
            if fila.get("codigo_pcge")
        }

    codigos_base = {cuenta["base_pcge"] for cuenta in CUENTAS_DEMO}
    faltantes = sorted(codigos_base - set(filas))
    if faltantes:
        codigos = ", ".join(faltantes)
        raise CommandError(
            f"Faltan códigos base requeridos en el catálogo PCGE: {codigos}."
        )

    return {codigo: filas[codigo] for codigo in sorted(codigos_base)}


def _obtener_modelo_opcional(nombre_modelo: str):
    """Obtiene un modelo de estructura_contable si ya fue incorporado al esquema."""
    try:
        return apps.get_model("estructura_contable", nombre_modelo)
    except LookupError:
        return None


class Command(BaseCommand):
    help = (
        "Carga controlada e idempotente del plan vigente, centros ADM/VEN/LOG, "
        "ancestros PCGE y cuentas operativas de demostración."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--codigo-empresa",
            default="EMP-01",
            help="Código de la empresa de prueba activa (por defecto: EMP-01).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        codigo_empresa = options["codigo_empresa"].strip()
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
            raise CommandError(
                "Indique una empresa de prueba activa (empresa_prueba='S')."
            )

        catalogo_base = validar_subconjunto_catalogo_pcge()

        # 1. Plan contable vigente (Tabla 17 SUNAT = '01')
        call_command(
            "preparar_plan_demo",
            empresa.codigo_empresa,
            stdout=self.stdout,
        )
        plan = PlanContable.objects.get(
            codigo_empresa=empresa.codigo_empresa,
            codigo_plan="GENERAL",
        )

        # 2. Centros de costo obligatorios (ADM, VEN, LOG)
        call_command(
            "preparar_centros_demo",
            codigo_empresa=empresa.codigo_empresa,
            stdout=self.stdout,
        )

        # 3. Ancestros PCGE (niveles 1 a 4) si el modelo físico ya está disponible
        modelo_nodo = _obtener_modelo_opcional("NodoPcge") or _obtener_modelo_opcional(
            "CatalogoPcge"
        )
        nodos_guardados = {}
        if modelo_nodo is not None:
            campos_nodo = {campo.name for campo in modelo_nodo._meta.fields}
            campo_codigo = "codigo_pcge" if "codigo_pcge" in campos_nodo else "codigo"
            campo_nombre = (
                "descripcion"
                if "descripcion" in campos_nodo
                else ("nombre" if "nombre" in campos_nodo else None)
            )
            for nodo in NODOS_PCGE_DEMO:
                defaults = {}
                if campo_nombre:
                    defaults[campo_nombre] = nodo["nombre"]
                if "nivel" in campos_nodo:
                    defaults["nivel"] = nodo["nivel"]
                if "padre" in campos_nodo and nodo["padre"]:
                    defaults["padre"] = nodos_guardados.get(nodo["padre"])
                instancia, _ = modelo_nodo.objects.get_or_create(
                    **{campo_codigo: nodo["codigo"]},
                    defaults=defaults,
                )
                nodos_guardados[nodo["codigo"]] = instancia
            self.stdout.write(
                f"PCGE: {len(NODOS_PCGE_DEMO)} nodos jerárquicos verificados."
            )
        else:
            codigos_pcge = ", ".join(sorted(catalogo_base))
            self.stdout.write(
                f"PCGE: jerarquía de {len(NODOS_PCGE_DEMO)} nodos validada "
                f"contra catálogo ({codigos_pcge})."
            )

        # 4. Cuentas operativas del plan si el modelo físico ya está disponible
        modelo_cuenta = _obtener_modelo_opcional("CuentaContable")
        if modelo_cuenta is not None:
            campos_cuenta = {campo.name for campo in modelo_cuenta._meta.fields}
            campo_codigo = (
                "codigo_cuenta" if "codigo_cuenta" in campos_cuenta else "codigo"
            )
            campo_nombre = (
                "nombre_cuenta"
                if "nombre_cuenta" in campos_cuenta
                else ("nombre" if "nombre" in campos_cuenta else None)
            )
            creadas = 0
            conservadas = 0
            for cuenta in CUENTAS_DEMO:
                defaults = {}
                if campo_nombre:
                    defaults[campo_nombre] = cuenta["nombre"]
                if "estado_registro" in campos_cuenta:
                    defaults["estado_registro"] = "A"
                if "imputable" in campos_cuenta:
                    defaults["imputable"] = True
                if "presupuestable" in campos_cuenta:
                    defaults["presupuestable"] = cuenta["presupuestable"]
                base = cuenta["base_pcge"]
                if "nodo_pcge" in campos_cuenta and base in nodos_guardados:
                    defaults["nodo_pcge"] = nodos_guardados[base]

                _, creada = modelo_cuenta.objects.get_or_create(
                    plan=plan,
                    **{campo_codigo: cuenta["codigo"]},
                    defaults=defaults,
                )
                if creada:
                    creadas += 1
                else:
                    conservadas += 1
            self.stdout.write(
                f"Cuentas demo: {creadas} creadas, {conservadas} conservadas."
            )
        else:
            self.stdout.write(
                f"Cuentas demo: {len(CUENTAS_DEMO)} definiciones operativas listas "
                "(6211001, 6352001, 6361001, 1041001)."
            )

        mensaje = f"Preparación demo completada para empresa {empresa.codigo_empresa}."
        self.stdout.write(self.style.SUCCESS(mensaje))
