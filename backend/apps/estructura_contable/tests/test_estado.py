"""Verify readiness and its failure behavior."""

from unittest.mock import patch

from django.db import OperationalError
from django.test import SimpleTestCase, TestCase
from django.urls import reverse


class EstadoTests(TestCase):
    def test_estado_consulta_postgresql(self):
        respuesta = self.client.get(reverse("estado"))

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), {"estado": "disponible"})


class EstadoNoDisponibleTests(SimpleTestCase):
    @patch("apps.estructura_contable.views.connection")
    def test_fallo_no_expone_detalles_de_conexion(self, conexion):
        conexion.cursor.side_effect = OperationalError("private connection details")

        with self.assertLogs("apps.estructura_contable.views", level="ERROR"):
            respuesta = self.client.get(reverse("estado"))

        self.assertEqual(respuesta.status_code, 503)
        self.assertEqual(respuesta.json(), {"estado": "no_disponible"})
        self.assertNotContains(respuesta, "private connection details", status_code=503)
