"""Verify controlled and idempotent demo data loading (TT03.3 and TT03.4)."""

from datetime import date
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.test import TestCase

from apps.estructura_contable import repositorio_centros
from apps.estructura_contable.centros_costo import CentroCostoReferencia
from apps.estructura_contable.management.commands.cargar_datos_demo import (
    CUENTAS_DEMO,
    NODOS_PCGE_DEMO,
    validar_subconjunto_catalogo_pcge,
)
from apps.estructura_contable.models import CuentaContable, NodoPcge, PlanContable
from apps.portal_comun.models import EmpresaComun

DDL_CENTROS = (
    'CREATE TABLE "F1M_CENTRO_COSTO" ('
    '"EmpCod" varchar(64) NOT NULL, '
    '"CcoCod" varchar(24) NOT NULL, '
    '"CcoNom" text NOT NULL, '
    '"CcoPadCod" varchar(24), '
    '"CcoEstReg" varchar(1) NOT NULL, '
    'PRIMARY KEY ("EmpCod", "CcoCod"), '
    "CHECK (\"CcoEstReg\" IN ('A', 'I'))"
    ")"
)


class CargarDatosDemoTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")

        with connection.cursor() as cursor:
            cursor.execute(sql)
            cursor.execute(DDL_CENTROS)

        EmpresaComun.objects.create(
            codigo_empresa="EMP-01",
            razon_social="Empresa Prueba Autorizada",
            ruc="20100000001",
            empresa_prueba="S",
            estado_registro="A",
        )
        EmpresaComun.objects.create(
            codigo_empresa="EMP-PROD",
            razon_social="Empresa Productiva",
            ruc="20100000002",
            empresa_prueba="N",
            estado_registro="A",
        )
        EmpresaComun.objects.create(
            codigo_empresa="EMP-INACT",
            razon_social="Empresa Prueba Inactiva",
            ruc="20100000003",
            empresa_prueba="S",
            estado_registro="I",
        )

    def test_jerarquia_pcge_y_catalogo_semilla_son_consistentes(self):
        catalogo = validar_subconjunto_catalogo_pcge()
        self.assertEqual(set(catalogo.keys()), {"1041", "6211", "6352", "6361"})

        codigos_nodos = {nodo["codigo"] for nodo in NODOS_PCGE_DEMO}
        for nodo in NODOS_PCGE_DEMO:
            if nodo["padre"] is not None:
                self.assertIn(nodo["padre"], codigos_nodos)

        for cuenta in CUENTAS_DEMO:
            self.assertIn(cuenta["base_pcge"], codigos_nodos)

    def test_rechaza_csv_con_bases_pero_sin_ancestros(self):
        with TemporaryDirectory() as directorio:
            ruta = Path(directorio) / "incompleto.csv"
            ruta.write_text("codigo_pcge\n1041\n6211\n6352\n6361\n", encoding="utf-8")
            with self.assertRaisesMessage(CommandError, "Faltan"):
                validar_subconjunto_catalogo_pcge(ruta)

    def test_ejecucion_repetida_no_duplica_ni_altera_datos_ajenos(self):
        # Registros ajenos a la demostración que deben permanecer intactos
        plan_ajeno = PlanContable.objects.create(
            codigo_empresa="EMP-PROD",
            codigo_plan="PROPIO",
            codigo_tipo_plan="01",
            nombre_plan="Plan propio no demo",
            fecha_inicio=date(2026, 1, 1),
        )
        repositorio_centros.guardar_centro(
            CentroCostoReferencia(
                codigo_empresa="EMP-01",
                codigo_centro="PROPIO",
                nombre_centro="Centro propio del usuario",
            )
        )
        repositorio_centros.guardar_centro(
            CentroCostoReferencia(
                codigo_empresa="EMP-PROD",
                codigo_centro="ADM",
                nombre_centro="Administración productiva",
            )
        )

        salida_1 = StringIO()
        salida_2 = StringIO()

        call_command("cargar_datos_demo", codigo_empresa="EMP-01", stdout=salida_1)
        call_command("cargar_datos_demo", codigo_empresa="EMP-01", stdout=salida_2)

        # Verifica mensajes de primera carga y conservación en segunda ejecución
        self.assertIn("Plan creado", salida_1.getvalue())
        self.assertIn("ADM: creado.", salida_1.getvalue())
        self.assertIn("Plan existente", salida_2.getvalue())
        self.assertIn("ADM: ya existe; se conserva.", salida_2.getvalue())

        # Verifica que no hay duplicados en planes ni centros
        self.assertEqual(
            PlanContable.objects.filter(codigo_empresa="EMP-01").count(), 1
        )
        centros_emp1 = repositorio_centros.listar_centros("EMP-01")
        self.assertEqual(
            {c.codigo_centro for c in centros_emp1},
            {"ADM", "VEN", "LOG", "PROPIO"},
        )
        centro_propio = next(c for c in centros_emp1 if c.codigo_centro == "PROPIO")
        self.assertEqual(centro_propio.nombre_centro, "Centro propio del usuario")

        # Verifica que los datos de otra empresa no fueron modificados
        plan_ajeno.refresh_from_db()
        self.assertEqual(plan_ajeno.nombre_plan, "Plan propio no demo")
        centros_prod = repositorio_centros.listar_centros("EMP-PROD")
        self.assertEqual(len(centros_prod), 1)
        self.assertEqual(centros_prod[0].nombre_centro, "Administración productiva")
        self.assertEqual(NodoPcge.objects.count(), len(NODOS_PCGE_DEMO))
        cuentas = CuentaContable.objects.filter(plan__codigo_empresa="EMP-01")
        self.assertEqual(
            set(cuentas.values_list("codigo_cuenta", flat=True)),
            {cuenta["codigo"] for cuenta in CUENTAS_DEMO},
        )
        ids_antes = set(cuentas.values_list("pk", flat=True))
        call_command("cargar_datos_demo", codigo_empresa="EMP-01", stdout=StringIO())
        self.assertEqual(set(cuentas.values_list("pk", flat=True)), ids_antes)

    def test_rechaza_empresa_inexistente_inactiva_o_no_autorizada_como_prueba(self):
        for codigo_invalido in ("NO-EXISTE", "EMP-PROD", "EMP-INACT"):
            with self.subTest(empresa=codigo_invalido), self.assertRaises(CommandError):
                call_command("cargar_datos_demo", codigo_empresa=codigo_invalido)
