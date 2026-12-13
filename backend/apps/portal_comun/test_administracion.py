"""Verify the administrative API against the reference PostgreSQL schema."""

from datetime import timedelta
from io import StringIO

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils.timezone import localdate

from apps.estructura_contable.models import PlanContable

from .models import AsignacionEmpresa, EmpresaComun, UsuarioAdministrado


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AdministracionPortalTests(TestCase):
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

        AsignacionEmpresa.objects.create(
            codigo_usuario="analista", codigo_empresa="EMP-01"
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

    def enviar(self, cliente, metodo, ruta, datos):
        return getattr(cliente, metodo)(
            ruta,
            datos,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )

    def test_administracion_exige_sesion_rol_y_csrf(self):
        usuario = self.iniciar_sesion("analista")
        admin = self.iniciar_sesion("jefatura")

        for recurso in ("empresas", "usuarios", "asignaciones"):
            with self.subTest(recurso=recurso):
                ruta = reverse(f"portal-{recurso}")
                self.assertEqual(self.client.get(ruta).status_code, 401)
                self.assertEqual(
                    usuario.get(ruta).json()["error"]["codigo"], "ROL_NO_AUTORIZADO"
                )
                respuesta = self.enviar(usuario, "post", ruta, {})
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "ROL_NO_AUTORIZADO"
                )
                self.assertEqual(admin.get(ruta).status_code, 200)
                self.assertEqual(
                    admin.post(ruta).json()["error"]["codigo"], "CSRF_INVALIDO"
                )

        for recurso, argumentos in (
            ("empresa", ["EMP-01"]),
            ("usuario", ["analista"]),
            ("asignacion", ["analista", "EMP-01"]),
        ):
            with self.subTest(recurso=recurso):
                ruta = reverse(f"portal-{recurso}", args=argumentos)
                respuesta = self.enviar(usuario, "patch", ruta, {})
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "ROL_NO_AUTORIZADO"
                )

        self.assertEqual(admin.get(reverse("portal-sesion")).json()["empresas"], [])

    def test_empresa_se_crea_edita_e_inactiva_sin_cambiar_identidad(self):
        admin = self.iniciar_sesion("jefatura")
        ruta = reverse("portal-empresas")
        datos = {
            "codigo_empresa": "EMP-NUEVA",
            "ruc": "01234567890",
            "razon_social": "Empresa nueva",
            "empresa_prueba": "S",
        }
        self.assertEqual(self.enviar(admin, "post", ruta, datos).status_code, 201)
        self.assertEqual(self.enviar(admin, "post", ruta, datos).status_code, 409)
        detalle = reverse("portal-empresa", args=["EMP-NUEVA"])
        respuesta = self.enviar(admin, "patch", detalle, {"codigo_empresa": "OTRA"})
        self.assertEqual(respuesta.status_code, 400)

        respuesta = self.enviar(admin, "patch", detalle, {"estado_registro": "I"})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(EmpresaComun.objects.get(pk="EMP-NUEVA").estado_registro, "I")

    def test_usuario_se_crea_con_hash_y_rol_por_defecto(self):
        admin = self.iniciar_sesion("jefatura")
        ruta = reverse("portal-usuarios")
        datos = {
            "codigo_usuario": "nuevo",
            "nombre_usuario": "nuevo",
            "nombre_completo": "Nombre de prueba",
            "contrasena": self.contrasena,
        }
        respuesta = self.enviar(admin, "post", ruta, datos)
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["rol_usuario"], "USR")
        self.assertNotIn("contrasena", respuesta.json())
        self.assertNotIn("hash_contrasena", respuesta.json())
        self.assertNotEqual(
            UsuarioAdministrado.objects.get(pk="nuevo").hash_contrasena, self.contrasena
        )

        detalle = reverse("portal-usuario", args=["nuevo"])
        nuevo = self.iniciar_sesion("nuevo")
        self.assertEqual(
            self.enviar(admin, "patch", detalle, {"rol_usuario": "ADM"}).status_code,
            200,
        )
        self.assertEqual(nuevo.get(ruta).status_code, 200)
        respuesta = self.enviar(
            admin, "patch", detalle, {"contrasena": "Nubes#Mar-51782"}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(nuevo.get(ruta).status_code, 401)

    def test_asignacion_activa_o_revoca_acceso_y_conserva_la_clave(self):
        admin = self.iniciar_sesion("jefatura")
        usuario = self.iniciar_sesion("analista")
        ruta = reverse("portal-asignaciones")
        acceso = reverse("portal-acceso")
        datos = {"codigo_usuario": "analista", "codigo_empresa": "EMP-02"}
        empresa_asignada = {"codigo_empresa": "EMP-01"}
        empresa_ajena = {"codigo_empresa": "EMP-02"}
        self.assertEqual(usuario.get(acceso, empresa_asignada).status_code, 200)
        respuesta = usuario.get(acceso, empresa_ajena)
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA")
        respuesta = self.enviar(
            admin, "post", ruta, {**datos, "codigo_empresa": "AJENA"}
        )
        self.assertEqual(respuesta.json()["error"]["codigo"], "REFERENCIA_INVALIDA")
        self.assertEqual(self.enviar(admin, "post", ruta, datos).status_code, 201)
        self.assertEqual(self.enviar(admin, "post", ruta, datos).status_code, 409)
        self.assertEqual(usuario.get(acceso, empresa_ajena).status_code, 200)

        detalle = reverse("portal-asignacion", args=["analista", "EMP-02"])
        respuesta = self.enviar(admin, "patch", detalle, {"estado_registro": "I"})
        self.assertEqual(respuesta.status_code, 200)
        respuesta = usuario.get(acceso, empresa_ajena)
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA")
        self.assertEqual(usuario.get(acceso, empresa_asignada).status_code, 200)
        respuesta = self.enviar(admin, "patch", detalle, {"estado_registro": "A"})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(usuario.get(acceso, empresa_ajena).status_code, 200)

    def test_planes_restringidos_por_empresa_y_vigencia(self):
        hoy = localdate()
        base = {
            "codigo_plan": "GENERAL",
            "codigo_tipo_plan": "01",
            "nombre_plan": "Plan de prueba",
            "fecha_inicio": hoy,
        }
        propio = PlanContable.objects.create(codigo_empresa="EMP-01", **base)
        ajeno = PlanContable.objects.create(codigo_empresa="EMP-02", **base)
        usuario = self.iniciar_sesion("analista")
        admin = self.iniciar_sesion("jefatura")
        AsignacionEmpresa.objects.create(
            codigo_usuario="jefatura", codigo_empresa="EMP-01"
        )
        listado = reverse("empresa-planes", args=["EMP-01"])
        respuesta = usuario.get(listado)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            [plan["id_plan"] for plan in respuesta.json()], [str(propio.pk)]
        )
        self.assertEqual(
            usuario.get(listado, HTTP_X_EMPRESA_ID="EMP-02").status_code, 400
        )
        self.assertEqual(
            usuario.get(reverse("empresa-planes", args=["EMP-02"])).status_code, 403
        )
        self.assertEqual(admin.get(listado).status_code, 200)
        self.assertEqual(
            admin.get(reverse("empresa-plan", args=["EMP-01", propio.pk])).status_code,
            200,
        )
        detalle = reverse("empresa-plan", args=["EMP-01", ajeno.pk])
        respuesta = usuario.get(detalle)
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["error"]["codigo"], "REGISTRO_NO_ENCONTRADO")

        propio.estado_registro = "I"
        propio.save(update_fields=["estado_registro"])
        vencido = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            **{
                **base,
                "codigo_plan": "VENCIDO",
                "fecha_inicio": hoy - timedelta(days=30),
                "fecha_fin": hoy - timedelta(days=1),
            },
        )
        respuesta = usuario.get(listado)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), [])
        detalle_vencido = reverse("empresa-plan", args=["EMP-01", vencido.pk])
        respuesta = usuario.get(detalle_vencido)
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["error"]["codigo"], "REGISTRO_NO_ENCONTRADO")

        vencido.estado_registro = "I"
        vencido.save(update_fields=["estado_registro"])
        PlanContable.objects.create(
            codigo_empresa="EMP-01",
            **{
                **base,
                "codigo_plan": "FUTURO",
                "fecha_inicio": hoy + timedelta(days=1),
            },
        )
        respuesta = usuario.get(listado)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), [])

    def test_listado_de_planes_no_consulta_por_cada_registro(self):
        hoy = localdate()
        plan = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan vigente",
            fecha_inicio=hoy,
        )
        usuario = self.iniciar_sesion("analista")
        ruta_lista = reverse("empresa-planes", args=["EMP-01"])

        with CaptureQueriesContext(connection) as consultas_uno:
            respuesta_uno = usuario.get(ruta_lista)

        for indice in range(1, 4):
            PlanContable.objects.create(
                codigo_empresa="EMP-01",
                codigo_plan=f"HISTORICO-{indice}",
                codigo_tipo_plan="01",
                nombre_plan=f"Plan histórico {indice}",
                fecha_inicio=hoy - timedelta(days=indice + 1),
                fecha_fin=hoy - timedelta(days=1),
                estado_registro="I",
            )

        with CaptureQueriesContext(connection) as consultas_varios:
            respuesta_varios = usuario.get(ruta_lista)

        consultas_plan_uno = [
            consulta
            for consulta in consultas_uno.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and PlanContable._meta.db_table in consulta["sql"]
        ]
        consultas_plan_varios = [
            consulta
            for consulta in consultas_varios.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and PlanContable._meta.db_table in consulta["sql"]
        ]

        self.assertEqual(respuesta_uno.status_code, 200)
        self.assertEqual(respuesta_varios.status_code, 200)
        self.assertEqual(
            [fila["id_plan"] for fila in respuesta_uno.json()], [str(plan.pk)]
        )
        self.assertEqual(
            [fila["id_plan"] for fila in respuesta_varios.json()], [str(plan.pk)]
        )
        self.assertEqual(len(consultas_plan_uno), 1)
        self.assertEqual(len(consultas_plan_varios), 1)

    def test_plan_demo_se_prepara_una_vez_para_empresa_de_prueba(self):
        for _ in range(2):
            call_command("preparar_plan_demo", "EMP-01", stdout=StringIO())

        plan = PlanContable.objects.get(codigo_empresa="EMP-01")
        self.assertEqual(plan.codigo_plan, "GENERAL")
        self.assertEqual(plan.codigo_tipo_plan, "01")

        with self.assertRaises(CommandError):
            call_command("preparar_plan_demo", "EMP-AJENA", stdout=StringIO())
