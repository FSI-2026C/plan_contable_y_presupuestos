"""Exercise the cost center API with the consolidated PostgreSQL table shape."""

from types import SimpleNamespace
from unittest.mock import patch

from django.db import connection
from django.test import Client, TestCase
from django.urls import reverse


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
