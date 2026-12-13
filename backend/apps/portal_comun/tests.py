"""Verify the portal's browser session and company access contract."""

from dataclasses import replace
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import DatabaseError
from django.test import Client, SimpleTestCase, override_settings
from django.urls import reverse

from .repositorio import UsuarioComun
from .sesiones import DURACION_SESION


class CsrfViewTests(SimpleTestCase):
    def test_prepara_cookie_sin_iniciar_sesion(self):
        cliente = Client(enforce_csrf_checks=True)
        respuesta = cliente.get(reverse("portal-csrf"))

        self.assertEqual(respuesta.status_code, 204)
        self.assertEqual(respuesta.content, b"")
        self.assertTrue(respuesta.cookies[settings.CSRF_COOKIE_NAME].value)
        self.assertNotIn(settings.SESSION_COOKIE_NAME, respuesta.cookies)
        self.assertIn("no-store", respuesta.headers["Cache-Control"])
        self.assertIn("Cookie", respuesta.headers["Vary"])

    def test_conserva_cookie_csrf_en_consultas_sucesivas(self):
        ruta = reverse("portal-csrf")
        primera = self.client.get(ruta)
        segunda = self.client.get(ruta)

        nombre_cookie = settings.CSRF_COOKIE_NAME
        self.assertEqual(
            primera.cookies[nombre_cookie].value,
            segunda.cookies[nombre_cookie].value,
        )


@override_settings(
    SESSION_ENGINE="django.contrib.sessions.backends.cache",
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class SesionPortalTests(SimpleTestCase):
    def setUp(self):
        self.cliente = Client(enforce_csrf_checks=True)
        self.ruta_sesion = reverse("portal-sesion")
        self.ruta_acceso = reverse("portal-acceso")
        self.usuario = UsuarioComun("USR-1", "usuario", "USR", make_password("prueba"))
        self.empresa = {"codigo_empresa": "EMP-01", "razon_social": "Empresa de prueba"}
        self.buscar_usuario = self.enterContext(
            patch(
                "apps.portal_comun.sesiones.buscar_usuario", return_value=self.usuario
            )
        )
        self.listar_empresas = self.enterContext(
            patch("apps.portal_comun.views.repositorio.listar_empresas")
        )
        self.listar_empresas.side_effect = self.empresas_de_prueba

    def empresas_de_prueba(self, codigo_usuario, *, codigo_empresa=None):
        self.assertEqual(codigo_usuario, self.usuario.codigo_usuario)
        if codigo_empresa in (None, self.empresa["codigo_empresa"]):
            return [self.empresa]
        return []

    def iniciar_sesion(self, contrasena="prueba"):
        self.cliente.get(reverse("portal-csrf"))
        return self.cliente.post(
            self.ruta_sesion,
            {"nombre_usuario": "usuario", "contrasena": contrasena},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )

    def test_sesion_lista_solo_empresas_asignadas_y_omite_el_hash(self):
        respuesta = self.cliente.get(self.ruta_sesion)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["error"]["codigo"], "SESION_REQUERIDA")
        self.assertEqual(self.iniciar_sesion().status_code, 204)
        respuesta = self.cliente.get(self.ruta_sesion)

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.json(),
            {
                "usuario": {
                    "codigo_usuario": "USR-1",
                    "nombre_usuario": "usuario",
                    "rol_usuario": "USR",
                },
                "empresas": [self.empresa],
            },
        )

    def test_login_requiere_csrf_y_credenciales_correctas(self):
        respuesta = self.cliente.post(self.ruta_sesion)
        self.assertEqual(respuesta.status_code, 403)
        self.buscar_usuario.assert_not_called()
        respuesta = self.iniciar_sesion("incorrecta")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["error"]["codigo"], "CREDENCIALES_INVALIDAS")
        self.assertEqual(self.cliente.get(self.ruta_sesion).status_code, 401)
        self.assertNotIn(settings.SESSION_COOKIE_NAME, self.cliente.cookies)

    def test_valida_empresa_asignada_y_rechaza_otra(self):
        self.assertEqual(self.iniciar_sesion().status_code, 204)

        for codigo, esperado in (("EMP-01", 200), ("EMP-02", 403)):
            with self.subTest(codigo=codigo):
                respuesta = self.cliente.get(
                    self.ruta_acceso, {"codigo_empresa": codigo}
                )
                self.assertEqual(respuesta.status_code, esperado)

        respuesta = self.cliente.get(
            self.ruta_acceso, {"codigo_empresa": "EMP-01"}, HTTP_X_EMPRESA_ID="EMP-02"
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_cierre_invalida_la_sesion_anterior(self):
        self.assertEqual(self.iniciar_sesion().status_code, 204)
        cookie = self.cliente.cookies[settings.SESSION_COOKIE_NAME].value
        respuesta = self.cliente.delete(
            self.ruta_sesion,
            HTTP_X_CSRFTOKEN=self.cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )
        self.assertEqual(respuesta.status_code, 204)
        cliente_anterior = Client()
        cliente_anterior.cookies[settings.SESSION_COOKIE_NAME] = cookie
        respuesta = cliente_anterior.get(self.ruta_sesion)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["error"]["codigo"], "SESION_REQUERIDA")

    def test_sesion_expira_a_las_ocho_horas(self):
        with patch("apps.portal_comun.sesiones.time", return_value=1000):
            self.assertEqual(self.iniciar_sesion().status_code, 204)

        with patch(
            "apps.portal_comun.sesiones.time", return_value=1000 + DURACION_SESION
        ):
            respuesta = self.cliente.get(self.ruta_sesion)

        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["error"]["codigo"], "SESION_REQUERIDA")

    def test_cambio_de_contrasena_invalida_la_sesion(self):
        self.assertEqual(self.iniciar_sesion().status_code, 204)
        self.buscar_usuario.return_value = replace(
            self.usuario, hash_contrasena=make_password("nueva")
        )
        self.assertEqual(self.cliente.get(self.ruta_sesion).status_code, 401)

    def test_fallo_del_maestro_devuelve_un_error_sin_detalles_internos(self):
        self.assertEqual(self.iniciar_sesion().status_code, 204)
        self.listar_empresas.side_effect = DatabaseError("detalle interno")

        with self.assertLogs("apps.portal_comun.views", level="ERROR"):
            respuesta = self.cliente.get(self.ruta_sesion)

        self.assertEqual(respuesta.status_code, 503)
        self.assertNotContains(respuesta, "detalle interno", status_code=503)
