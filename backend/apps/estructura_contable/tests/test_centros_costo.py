"""Test stable cost center rules before connecting them to shared storage."""

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

from apps.estructura_contable.centros_costo import (
    CentroCostoReferencia,
    validar_codigo_centro,
    validar_codigo_unico,
    validar_estado_centro,
    validar_jerarquia,
)


class ValidacionCentroCostoTests(SimpleTestCase):
    def test_rechaza_codigo_vacio_y_mayor_a_24_caracteres(self):
        for codigo in ("", " " * 3, "C" * 25, "ADM/01"):
            with self.subTest(codigo=codigo), self.assertRaises(ValidationError):
                validar_codigo_centro(codigo)

    def test_acepta_codigo_de_hasta_24_caracteres(self):
        validar_codigo_centro("C" * 24)

    def test_estado_solo_admite_activo_o_inactivo(self):
        validar_estado_centro("A")
        validar_estado_centro("I")

        with self.assertRaises(ValidationError):
            validar_estado_centro("X")

    def test_codigo_debe_ser_unico_dentro_de_la_empresa(self):
        centros = [CentroCostoReferencia("EMP-1", "ADM")]

        with self.assertRaises(ValidationError):
            validar_codigo_unico("EMP-1", "ADM", centros)

    def test_mismo_codigo_se_permite_en_otra_empresa(self):
        centros = [CentroCostoReferencia("EMP-1", "ADM")]

        validar_codigo_unico("EMP-2", "ADM", centros)

    def test_padre_debe_existir_en_la_misma_empresa(self):
        centros = [CentroCostoReferencia("EMP-2", "ADM")]

        with self.assertRaises(ValidationError):
            validar_jerarquia("EMP-1", "VEN", "ADM", centros)

    def test_padre_no_puede_ser_el_mismo_centro(self):
        centros = [CentroCostoReferencia("EMP-1", "ADM")]

        with self.assertRaises(ValidationError):
            validar_jerarquia("EMP-1", "ADM", "ADM", centros)

    def test_rechaza_ciclo_indirecto_en_la_jerarquia(self):
        centros = [
            CentroCostoReferencia("EMP-1", "ADM", "VEN"),
            CentroCostoReferencia("EMP-1", "VEN", "LOG"),
            CentroCostoReferencia("EMP-1", "LOG"),
        ]

        with self.assertRaises(ValidationError):
            validar_jerarquia("EMP-1", "LOG", "ADM", centros)

    def test_permite_padre_de_la_misma_empresa_sin_ciclo(self):
        centros = [CentroCostoReferencia("EMP-1", "ADM")]

        validar_jerarquia("EMP-1", "VEN", "ADM", centros)
