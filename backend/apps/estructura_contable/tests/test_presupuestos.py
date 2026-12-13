"""Verify budget header persistence, currency checks, and API rules in PostgreSQL."""

from datetime import date, timedelta
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import IntegrityError, connection, transaction
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils.timezone import localdate

from apps.estructura_contable.models import (
    PRESUPUESTO_APROBADO_UNICO,
    PlanContable,
    Presupuesto,
)
from apps.estructura_contable.monedas import ErrorConsultaMoneda, MonedaReferencia
from apps.portal_comun.models import (
    AsignacionEmpresa,
    EmpresaComun,
    UsuarioAdministrado,
)


class PresupuestoModeloTests(TestCase):
    def setUp(self):
        self.plan = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )

    def test_restricciones_de_unicidad_y_un_solo_aprobado_por_plan_y_anio(self):
        borrador = Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2026-V1",
            anio=2026,
            version=1,
            codigo_moneda="PEN",
            estado_presupuesto="APR",
        )
        Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2026-V2",
            anio=2026,
            version=2,
            codigo_moneda="PEN",
            estado_presupuesto="BOR",
        )
        Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2026-V3",
            anio=2026,
            version=3,
            codigo_moneda="PEN",
            estado_presupuesto="ANU",
        )

        with self.assertRaises(IntegrityError), transaction.atomic():
            Presupuesto.objects.create(
                plan=self.plan,
                codigo_presupuesto="PRE-2026-V1",
                anio=2026,
                version=4,
                codigo_moneda="PEN",
            )

        with self.assertRaises(IntegrityError), transaction.atomic():
            Presupuesto.objects.create(
                plan=self.plan,
                codigo_presupuesto="PRE-2026-OTRO",
                anio=2026,
                version=1,
                codigo_moneda="PEN",
            )

        with self.assertRaises(IntegrityError) as error, transaction.atomic():
            Presupuesto.objects.create(
                plan=self.plan,
                codigo_presupuesto="PRE-2026-APR2",
                anio=2026,
                version=5,
                codigo_moneda="PEN",
                estado_presupuesto="APR",
            )

        self.assertEqual(
            error.exception.__cause__.diag.constraint_name,
            PRESUPUESTO_APROBADO_UNICO,
        )

        borrador.estado_presupuesto = "ANU"
        borrador.save(update_fields=["estado_presupuesto"])
        nuevo_aprobado = Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2026-APR2",
            anio=2026,
            version=5,
            codigo_moneda="PEN",
            estado_presupuesto="APR",
        )
        self.assertEqual(nuevo_aprobado.estado_presupuesto, "APR")


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class PresupuestoApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")

        with connection.cursor() as cursor:
            cursor.execute(sql)

        cls.contrasena = "Brisa!Sol-Orbita-45"
        for codigo, rol in (("jefatura", "ADM"), ("analista", "USR")):
            UsuarioAdministrado.objects.create(
                codigo_usuario=codigo,
                nombre_usuario=codigo,
                nombre_completo=codigo,
                rol_usuario=rol,
                hash_contrasena=make_password(cls.contrasena),
            )

        for codigo in ("EMP-01", "EMP-02"):
            EmpresaComun.objects.create(
                codigo_empresa=codigo,
                razon_social=codigo,
                ruc="12345678901",
                empresa_prueba="S",
            )

        for codigo_usuario in ("jefatura", "analista"):
            AsignacionEmpresa.objects.create(
                codigo_usuario=codigo_usuario, codigo_empresa="EMP-01"
            )

        hoy = localdate()
        cls.plan_emp1 = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan EMP-01",
            fecha_inicio=hoy - timedelta(days=1),
        )
        cls.plan_emp1_inactivo = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="HISTORICO",
            codigo_tipo_plan="01",
            nombre_plan="Plan histórico",
            fecha_inicio=hoy - timedelta(days=30),
            fecha_fin=hoy - timedelta(days=2),
            estado_registro="I",
        )
        cls.plan_emp2 = PlanContable.objects.create(
            codigo_empresa="EMP-02",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan EMP-02",
            fecha_inicio=hoy - timedelta(days=1),
        )

    def iniciar_sesion(self, nombre):
        cliente = Client(enforce_csrf_checks=True)
        cliente.get(reverse("portal-csrf"))
        respuesta = self.enviar(
            cliente,
            "post",
            reverse("portal-sesion"),
            {"nombre_usuario": nombre, "contrasena": self.contrasena},
        )
        self.assertEqual(respuesta.status_code, 204)
        return cliente

    def enviar(self, cliente, metodo, ruta, datos, **extra):
        return getattr(cliente, metodo)(
            ruta,
            datos,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
            **extra,
        )

    def test_crear_listar_y_consultar_borrador_en_pen_con_roles_autorizados(self):
        ruta_lista = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )

        self.assertEqual(self.client.get(ruta_lista).status_code, 401)

        usuario = self.iniciar_sesion("analista")
        sin_csrf = usuario.post(
            ruta_lista,
            {"codigo_presupuesto": "PRE-2026", "anio": 2026},
            content_type="application/json",
        )
        self.assertEqual(sin_csrf.status_code, 403)
        self.assertEqual(sin_csrf.json()["error"]["codigo"], "CSRF_INVALIDO")

        creado = self.enviar(
            usuario,
            "post",
            ruta_lista,
            {
                "codigo_presupuesto": "PRE-2026-01",
                "nombre_presupuesto": "Presupuesto operativo 2026",
                "anio": 2026,
            },
        )
        self.assertEqual(creado.status_code, 201)
        cuerpo = creado.json()
        self.assertEqual(cuerpo["estado_presupuesto"], "BOR")
        self.assertEqual(cuerpo["codigo_moneda"], "PEN")
        self.assertEqual(cuerpo["version"], 1)
        self.assertEqual(cuerpo["codigo_empresa"], "EMP-01")
        self.assertEqual(cuerpo["codigo_plan"], "GENERAL")

        listado = usuario.get(f"{ruta_lista}?anio=2026&estado_presupuesto=BOR")
        self.assertEqual(listado.status_code, 200)
        self.assertEqual(len(listado.json()), 1)

        ruta_detalle = reverse(
            "plan-presupuesto",
            args=["EMP-01", self.plan_emp1.id_plan, cuerpo["id_presupuesto"]],
        )
        detalle = usuario.get(ruta_detalle)
        self.assertEqual(detalle.status_code, 200)
        self.assertEqual(detalle.json()["codigo_presupuesto"], "PRE-2026-01")

    def test_listado_carga_plan_en_una_consulta_para_varios_presupuestos(self):
        usuario = self.iniciar_sesion("analista")
        ruta_lista = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )

        Presupuesto.objects.create(
            plan=self.plan_emp1,
            codigo_presupuesto="PRE-CONSULTA-1",
            anio=2026,
            version=1,
            codigo_moneda="PEN",
        )

        with CaptureQueriesContext(connection) as consultas_uno:
            respuesta_uno = usuario.get(ruta_lista)

        for version in range(2, 5):
            Presupuesto.objects.create(
                plan=self.plan_emp1,
                codigo_presupuesto=f"PRE-CONSULTA-{version}",
                anio=2026,
                version=version,
                codigo_moneda="PEN",
            )

        with CaptureQueriesContext(connection) as consultas_varios:
            respuesta_varios = usuario.get(ruta_lista)

        self.assertEqual(respuesta_uno.status_code, 200)
        self.assertEqual(respuesta_varios.status_code, 200)
        self.assertEqual(len(respuesta_varios.json()), 4)
        tablas_listado = (
            Presupuesto._meta.db_table,
            PlanContable._meta.db_table,
        )
        consultas_listado_uno = [
            consulta
            for consulta in consultas_uno.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and any(tabla in consulta["sql"] for tabla in tablas_listado)
        ]
        consultas_listado_varios = [
            consulta
            for consulta in consultas_varios.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and any(tabla in consulta["sql"] for tabla in tablas_listado)
        ]
        self.assertEqual(len(consultas_listado_uno), 2)
        self.assertEqual(len(consultas_listado_varios), 2)

    def test_rechaza_duplicados_campos_reservados_moneda_invalida_y_plan_inactivo(self):
        usuario = self.iniciar_sesion("jefatura")
        ruta_lista = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )

        self.assertEqual(
            self.enviar(
                usuario,
                "post",
                ruta_lista,
                {"codigo_presupuesto": "PRE-2026", "anio": 2026, "version": 1},
            ).status_code,
            201,
        )

        codigo_repetido = self.enviar(
            usuario,
            "post",
            ruta_lista,
            {"codigo_presupuesto": "PRE-2026", "anio": 2026, "version": 2},
        )
        self.assertEqual(codigo_repetido.status_code, 409)
        self.assertEqual(
            codigo_repetido.json()["error"]["codigo"], "REGISTRO_DUPLICADO"
        )

        version_repetida = self.enviar(
            usuario,
            "post",
            ruta_lista,
            {"codigo_presupuesto": "PRE-2026-B", "anio": 2026, "version": 1},
        )
        self.assertEqual(version_repetida.status_code, 409)
        self.assertEqual(
            version_repetida.json()["error"]["codigo"], "REGISTRO_DUPLICADO"
        )

        con_estado_reservado = self.enviar(
            usuario,
            "post",
            ruta_lista,
            {
                "codigo_presupuesto": "PRE-APR",
                "anio": 2026,
                "version": 3,
                "estado_presupuesto": "APR",
            },
        )
        self.assertEqual(con_estado_reservado.status_code, 400)
        self.assertEqual(
            con_estado_reservado.json()["error"]["codigo"], "SOLICITUD_INVALIDA"
        )

        otra_moneda = self.enviar(
            usuario,
            "post",
            ruta_lista,
            {
                "codigo_presupuesto": "PRE-USD",
                "anio": 2026,
                "version": 3,
                "codigo_moneda": "USD",
            },
        )
        self.assertEqual(otra_moneda.status_code, 400)
        self.assertEqual(otra_moneda.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

        with patch(
            "apps.estructura_contable.monedas.consultar_moneda",
            return_value=MonedaReferencia("PEN", "Sol", "S/", "I", simulada=True),
        ):
            pen_inactivo = self.enviar(
                usuario,
                "post",
                ruta_lista,
                {"codigo_presupuesto": "PRE-INACT", "anio": 2026, "version": 4},
            )
        self.assertEqual(pen_inactivo.status_code, 400)
        self.assertEqual(pen_inactivo.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

        for codigo_invalido in ("   ", "PRE/2026"):
            with self.subTest(codigo=codigo_invalido):
                invalido = self.enviar(
                    usuario,
                    "post",
                    ruta_lista,
                    {"codigo_presupuesto": codigo_invalido, "anio": 2026, "version": 5},
                )
                self.assertEqual(invalido.status_code, 400)

        ruta_inactivo = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1_inactivo.id_plan]
        )
        en_plan_inactivo = self.enviar(
            usuario,
            "post",
            ruta_inactivo,
            {"codigo_presupuesto": "PRE-HIST", "anio": 2026},
        )
        self.assertEqual(en_plan_inactivo.status_code, 400)
        self.assertEqual(en_plan_inactivo.json()["error"]["codigo"], "PLAN_NO_VIGENTE")

    def test_aislamiento_por_empresa_y_plan_y_fallo_de_consulta_de_moneda(self):
        usuario = self.iniciar_sesion("analista")
        presupuesto_ajeno = Presupuesto.objects.create(
            plan=self.plan_emp2,
            codigo_presupuesto="PRE-EMP2",
            anio=2026,
            version=1,
            codigo_moneda="PEN",
        )
        presupuesto_historico = Presupuesto.objects.create(
            plan=self.plan_emp1_inactivo,
            codigo_presupuesto="PRE-2025",
            anio=2025,
            version=1,
            codigo_moneda="PEN",
        )

        ruta_emp2 = reverse(
            "plan-presupuestos", args=["EMP-02", self.plan_emp2.id_plan]
        )
        self.assertEqual(usuario.get(ruta_emp2).status_code, 403)

        ruta_plan_cruzado = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp2.id_plan]
        )
        self.assertEqual(usuario.get(ruta_plan_cruzado).status_code, 404)

        ruta_detalle_cruzado = reverse(
            "plan-presupuesto",
            args=["EMP-01", self.plan_emp1.id_plan, presupuesto_ajeno.id_presupuesto],
        )
        self.assertEqual(usuario.get(ruta_detalle_cruzado).status_code, 404)

        ruta_historico = reverse(
            "plan-presupuesto",
            args=[
                "EMP-01",
                self.plan_emp1_inactivo.id_plan,
                presupuesto_historico.id_presupuesto,
            ],
        )
        self.assertEqual(usuario.get(ruta_historico).status_code, 200)

        ruta_emp1 = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )
        contradictoria = usuario.get(ruta_emp1, HTTP_X_EMPRESA_ID="EMP-02")
        self.assertEqual(contradictoria.status_code, 400)
        self.assertEqual(
            contradictoria.json()["error"]["codigo"], "EMPRESA_CONTRADICTORIA"
        )

        with (
            self.assertLogs("apps.estructura_contable.presupuestos", level="ERROR"),
            patch(
                "apps.estructura_contable.monedas.consultar_moneda",
                side_effect=ErrorConsultaMoneda("catalogo no disponible"),
            ),
        ):
            fallo = self.enviar(
                usuario,
                "post",
                ruta_emp1,
                {"codigo_presupuesto": "PRE-503", "anio": 2026},
            )

        self.assertEqual(fallo.status_code, 503)
        self.assertEqual(fallo.json()["error"]["codigo"], "MONEDA_NO_DISPONIBLE")
        self.assertNotIn("catalogo no disponible", fallo.content.decode())
        self.assertFalse(
            Presupuesto.objects.filter(codigo_presupuesto="PRE-503").exists()
        )
