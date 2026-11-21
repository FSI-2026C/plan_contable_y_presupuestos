"""Verify that the portal can prepare CSRF before login."""

from django.conf import settings
from django.test import Client, SimpleTestCase
from django.urls import reverse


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
