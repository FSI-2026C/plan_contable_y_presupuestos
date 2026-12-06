"""Exercise the cost center API with the consolidated PostgreSQL table shape."""

from concurrent.futures import ThreadPoolExecutor
from io import StringIO
from threading import Barrier
from types import SimpleNamespace
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase
from django.urls import reverse

from apps.estructura_contable import repositorio_centros
from apps.estructura_contable.centros_costo import CentroCostoReferencia


class CentrosCostoApiTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        with connection.cursor() as cursor:
            cursor.execute(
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

    @classmethod
    def tearDownClass(cls):
        with connection.cursor() as cursor:
            cursor.execute('DROP TABLE "F1M_CENTRO_COSTO"')
        super().tearDownClass()

    def setUp(self):
        self.usuario = SimpleNamespace(codigo_usuario="USR-01", rol_usuario="ADM")
        self.cliente = Client()
        parches = [
            patch(
                "apps.estructura_contable.centros_views.sesiones.usuario_de_sesion",
                return_value=self.usuario,
            ),
            patch("apps.estructura_contable.centros_views.comprobar_empresa"),
            patch(
                "apps.estructura_contable.centros_views.SessionAuthentication.enforce_csrf"
            ),
        ]
        for parche in parches:
            parche.start()
            self.addCleanup(parche.stop)

    def test_crea_consulta_edita_e_inactiva_un_centro(self):
        lista = reverse("centros-empresa", args=["EMP-01"])
        detalle = reverse("centro-empresa", args=["EMP-01", "ADM"])

        creado = self.cliente.post(
            lista,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )

        self.assertEqual(creado.status_code, 201)
        self.assertEqual(creado.json()["estado_registro"], "A")
        self.assertEqual(self.cliente.get(detalle).status_code, 200)

        editado = self.cliente.patch(
            detalle,
            {"nombre_centro": "Administración general"},
            content_type="application/json",
        )
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.json()["nombre_centro"], "Administración general")

        inactivado = self.cliente.patch(
            detalle,
            {"estado_registro": "I"},
            content_type="application/json",
        )
        self.assertEqual(inactivado.status_code, 200)
        self.assertEqual(inactivado.json()["estado_registro"], "I")
        self.assertEqual(self.cliente.get(detalle).status_code, 200)

    def test_no_permite_codigos_repetidos_ni_padres_de_otra_empresa(self):
        lista = reverse("centros-empresa", args=["EMP-01"])
        payload = {"codigo_centro": "ADM", "nombre_centro": "Administración"}
        self.assertEqual(
            self.cliente.post(
                lista, payload, content_type="application/json"
            ).status_code,
            201,
        )
        duplicado = self.cliente.post(lista, payload, content_type="application/json")
        self.assertEqual(duplicado.status_code, 400)

        con_padre_ajeno = self.cliente.post(
            lista,
            {
                "codigo_centro": "HIJO",
                "nombre_centro": "Hijo",
                "codigo_centro_padre": "NO-EXISTE",
            },
            content_type="application/json",
        )
        self.assertEqual(con_padre_ajeno.status_code, 400)

    def test_usuario_sin_rol_adm_no_puede_modificar(self):
        self.usuario.rol_usuario = "USR"
        respuesta = self.cliente.post(
            reverse("centros-empresa", args=["EMP-01"]),
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )
        self.assertEqual(respuesta.status_code, 403)

    def test_empresa_solicitada_no_ve_centros_de_otra_empresa(self):
        self.cliente.post(
            reverse("centros-empresa", args=["EMP-01"]),
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )
        respuesta = self.cliente.get(reverse("centro-empresa", args=["EMP-02", "ADM"]))
        self.assertEqual(respuesta.status_code, 404)

    def test_prepara_centros_demo_sin_duplicarlos(self):
        primera_salida = StringIO()
        segunda_salida = StringIO()

        call_command(
            "preparar_centros_demo",
            codigo_empresa="EMP-01",
            stdout=primera_salida,
        )
        call_command(
            "preparar_centros_demo",
            codigo_empresa="EMP-01",
            stdout=segunda_salida,
        )

        self.assertIn("ADM: creado.", primera_salida.getvalue())
        self.assertIn("ADM: ya existe; se conserva.", segunda_salida.getvalue())
        self.assertEqual(len(repositorio_centros.listar_centros("EMP-01")), 3)


class CentrosCostoConcurrenciaTests(TransactionTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        with connection.cursor() as cursor:
            cursor.execute(
                'CREATE TABLE "F1M_CENTRO_COSTO" ('
                '"EmpCod" varchar(64) NOT NULL, '
                '"CcoCod" varchar(24) NOT NULL, '
                '"CcoNom" text NOT NULL, '
                '"CcoPadCod" varchar(24), '
                '"CcoEstReg" varchar(1) NOT NULL, '
                'PRIMARY KEY ("EmpCod", "CcoCod")'
                ")"
            )

    @classmethod
    def tearDownClass(cls):
        with connection.cursor() as cursor:
            cursor.execute('DROP TABLE "F1M_CENTRO_COSTO"')
        super().tearDownClass()

    def test_dos_creaciones_simultaneas_conservan_un_solo_codigo(self):
        barrera = Barrier(2)
        listar_original = repositorio_centros.listar_centros

        def listar_sincronizado(codigo_empresa):
            centros = listar_original(codigo_empresa)
            barrera.wait(timeout=10)
            return centros

        def crear():
            connections.close_all()
            centro = CentroCostoReferencia(
                codigo_empresa="EMP-CONCURRENTE",
                codigo_centro="ADM",
                nombre_centro="Administración",
            )
            try:
                repositorio_centros.guardar_centro(centro)
                return "creado"
            except ValidationError:
                return "duplicado"
            finally:
                connections.close_all()

        with (
            patch.object(
                repositorio_centros,
                "listar_centros",
                side_effect=listar_sincronizado,
            ),
            ThreadPoolExecutor(max_workers=2) as ejecutor,
        ):
            resultados = list(ejecutor.map(lambda _: crear(), range(2)))

        self.assertCountEqual(resultados, ["creado", "duplicado"])
        self.assertEqual(len(repositorio_centros.listar_centros("EMP-CONCURRENTE")), 1)
