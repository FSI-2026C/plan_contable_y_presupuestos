"""Verify authorization and effective dates for the dimensions API."""

from datetime import date
from uuid import uuid4

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from apps.estructura_contable.dimensiones import habilitar_centro
from apps.estructura_contable.models import CuentaContable, NodoPcge, PlanContable
from apps.portal_comun.models import (
    AsignacionEmpresa,
    EmpresaComun,
    UsuarioAdministrado,
)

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


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class DimensionesApiTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        with connection.cursor() as cursor:
            cursor.execute(DDL_CENTROS)

    @classmethod
    def tearDownClass(cls):
        with connection.cursor() as cursor:
            cursor.execute('DROP TABLE "F1M_CENTRO_COSTO"')
        super().tearDownClass()

    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")
        with connection.cursor() as cursor:
            cursor.execute(sql)

        cls.contrasena = "Dimensiones-Api-45"
        for codigo, rol in (("analista-dim", "USR"), ("externo-dim", "USR")):
            UsuarioAdministrado.objects.create(
                codigo_usuario=codigo,
                nombre_usuario=codigo,
                nombre_completo=codigo,
                rol_usuario=rol,
                hash_contrasena=make_password(cls.contrasena),
            )
        for codigo in ("EMP-DIM", "EMP-AJENA"):
            EmpresaComun.objects.create(
                codigo_empresa=codigo,
                razon_social=codigo,
                ruc="20100000001" if codigo == "EMP-DIM" else "20100000002",
                empresa_prueba="S",
            )
        AsignacionEmpresa.objects.create(
            codigo_usuario="analista-dim",
            codigo_empresa="EMP-DIM",
        )

        cls.plan = PlanContable.objects.create(
            codigo_empresa="EMP-DIM",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )
        cls.nodo = NodoPcge.objects.create(
            codigo_pcge="6211",
            descripcion="Gastos de personal",
        )
        cls.cuenta = CuentaContable.objects.create(
            id_cuenta=uuid4(),
            plan=cls.plan,
            codigo_cuenta="6211001",
            nombre_cuenta="Sueldos",
            nodo_pcge=cls.nodo,
            naturaleza="D",
            imputable=True,
            requiere_centro=True,
            fecha_inicio=date(2026, 1, 1),
        )

    def setUp(self):
        with connection.cursor() as cursor:
            cursor.executemany(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s)",
                [
                    ("EMP-DIM", "ADM", "Administración", "A"),
                    ("EMP-DIM", "VEN", "Ventas", "A"),
                    ("EMP-DIM", "INA", "Inactivo", "I"),
                    ("EMP-AJENA", "EXT", "Centro ajeno", "A"),
                ],
            )
        self.cliente = self.iniciar_sesion("analista-dim")
        self.ruta = reverse(
            "cuenta-dimensiones",
            args=["EMP-DIM", self.plan.pk, self.cuenta.pk],
        )
        habilitar_centro(self.cuenta, "ADM", date(2026, 6, 1))

    def iniciar_sesion(self, usuario):
        cliente = Client(enforce_csrf_checks=True)
        cliente.get(reverse("portal-csrf"))
        respuesta = cliente.post(
            reverse("portal-sesion"),
            {"nombre_usuario": usuario, "contrasena": self.contrasena},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )
        self.assertEqual(respuesta.status_code, 204)
        return cliente

    def test_consulta_filtra_centros_por_empresa_estado_y_fecha(self):
        respuesta = self.cliente.get(self.ruta, {"fecha_operacion": "2026-06-01"})

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["cuenta_id"], str(self.cuenta.pk))
        self.assertEqual(datos["fecha_operacion"], "2026-06-01")
        self.assertEqual(datos["centros_habilitados"], ["ADM"])
        self.assertTrue(datos["requiere_centro"])

    def test_consulta_rechaza_fecha_fuera_de_vigencia_y_parametros_ajenos(self):
        fuera_de_vigencia = self.cliente.get(
            self.ruta, {"fecha_operacion": "2025-12-31"}
        )
        parametro_ajeno = self.cliente.get(
            self.ruta,
            {"fecha_operacion": "2026-06-01", "codigo_empresa": "EMP-AJENA"},
        )

        self.assertEqual(fuera_de_vigencia.status_code, 400)
        self.assertEqual(parametro_ajeno.status_code, 400)

    def test_habilita_centro_con_csrf_y_devuelve_dimensiones_actualizadas(self):
        respuesta = self.cliente.post(
            self.ruta,
            {"codigo_centro": "VEN", "fecha_operacion": "2026-06-01"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.cliente.cookies[settings.CSRF_COOKIE_NAME].value,
            HTTP_X_EMPRESA_ID="EMP-DIM",
        )

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["centros_habilitados"], ["ADM", "VEN"])

    def test_no_habilita_sin_csrf_ni_centros_inactivos_o_ajenos(self):
        sin_csrf = self.cliente.post(
            self.ruta,
            {"codigo_centro": "VEN", "fecha_operacion": "2026-06-01"},
            content_type="application/json",
        )
        inactivo = self.cliente.post(
            self.ruta,
            {"codigo_centro": "INA", "fecha_operacion": "2026-06-01"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )
        ajeno = self.cliente.post(
            self.ruta,
            {"codigo_centro": "EXT", "fecha_operacion": "2026-06-01"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )

        self.assertEqual(sin_csrf.status_code, 403)
        self.assertEqual(inactivo.status_code, 400)
        self.assertEqual(ajeno.status_code, 400)

    def test_restringe_sesion_y_empresa_autorizada(self):
        sin_sesion = Client().get(self.ruta, {"fecha_operacion": "2026-06-01"})
        sin_empresa = self.iniciar_sesion("externo-dim").get(
            self.ruta, {"fecha_operacion": "2026-06-01"}
        )

        self.assertEqual(sin_sesion.status_code, 401)
        self.assertEqual(sin_empresa.status_code, 403)
