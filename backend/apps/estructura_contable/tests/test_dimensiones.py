"""Check account-center ownership, effective dates, and required dimensions."""

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from threading import Barrier

from django.core.exceptions import ValidationError
from django.db import connection, connections
from django.test import TestCase, TransactionTestCase

from apps.estructura_contable.dimensiones import (
    habilitar_centro,
    validar_centro_para_operacion,
)
from apps.estructura_contable.models import (
    CuentaContable,
    HabilitacionCuentaCentro,
    NodoPcge,
    PlanContable,
)
from apps.estructura_contable.validaciones_presupuesto import (
    validar_asignacion_mensual,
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


class HabilitacionesCuentaCentroTests(TestCase):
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

    def setUp(self):
        self.plan = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )
        with connection.cursor() as cursor:
            cursor.executemany(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s)",
                [
                    ("EMP-01", "ADM", "Administración", "A"),
                    ("EMP-01", "INA", "Inactivo", "I"),
                    ("EMP-02", "ADM", "Administración ajena", "A"),
                    ("EMP-02", "XTR", "Centro ajeno", "A"),
                ],
            )

    def crear_cuenta(self, **cambios):
        valores = {
            "id_cuenta": uuid.uuid4(),
            "id_plan": self.plan.pk,
            "estado_registro": "A",
            "fecha_inicio": date(2026, 1, 1),
            "fecha_fin": None,
            "imputable": True,
            "requiere_centro": False,
            "presupuestable": False,
        }
        valores.update(cambios)
        valores["plan_id"] = valores.pop("id_plan")
        nodo, _ = NodoPcge.objects.get_or_create(
            codigo_pcge="6211", defaults={"descripcion": "Sueldos"}
        )
        return CuentaContable.objects.create(
            **valores,
            codigo_cuenta=f"6211{CuentaContable.objects.count() + 1:03d}",
            nombre_cuenta="Cuenta de prueba",
            naturaleza="D",
            nodo_pcge=nodo,
        )

    def test_habilita_una_cuenta_con_un_centro_activo_de_su_empresa(self):
        cuenta = self.crear_cuenta()

        habilitacion = habilitar_centro(cuenta, "ADM", date(2026, 6, 1))

        self.assertEqual(habilitacion.cuenta_id, cuenta.id_cuenta)
        self.assertEqual(habilitacion.plan_id, cuenta.plan_id)
        self.assertEqual(habilitacion.codigo_centro, "ADM")
        self.assertEqual(habilitacion.estado_registro, "A")

    def test_rechaza_duplicado_centro_ajeno_e_inactivo(self):
        cuenta = self.crear_cuenta()
        habilitar_centro(cuenta, "ADM", date(2026, 6, 1))

        with self.assertRaises(ValidationError):
            habilitar_centro(cuenta, "ADM", date(2026, 6, 1))

        with self.assertRaises(ValidationError):
            habilitar_centro(cuenta, "INA", date(2026, 6, 1))

        with self.assertRaises(ValidationError):
            habilitar_centro(cuenta, "XTR", date(2026, 6, 1))

        self.assertEqual(HabilitacionCuentaCentro.objects.count(), 1)

    def test_valida_estado_imputabilidad_y_vigencia_de_la_cuenta(self):
        with self.assertRaises(ValidationError):
            habilitar_centro(
                self.crear_cuenta(estado_registro="I"), "ADM", date(2026, 6, 1)
            )

        with self.assertRaises(ValidationError):
            habilitar_centro(
                self.crear_cuenta(imputable=False), "ADM", date(2026, 6, 1)
            )

        with self.assertRaises(ValidationError):
            habilitar_centro(
                self.crear_cuenta(fecha_fin=date(2026, 5, 31)),
                "ADM",
                date(2026, 6, 1),
            )

    def test_centro_es_opcional_si_la_cuenta_no_lo_exige(self):
        cuenta = self.crear_cuenta()

        self.assertIsNone(
            validar_centro_para_operacion(
                cuenta=cuenta,
                codigo_centro=None,
                fecha_operacion=date(2026, 6, 1),
            )
        )

    def test_rechaza_cuenta_no_persistida_y_recarga_estado_real(self):
        falsa = CuentaContable(id_cuenta=uuid.uuid4())
        with self.assertRaises(ValidationError):
            habilitar_centro(falsa, "ADM", date(2026, 6, 1))
        cuenta = self.crear_cuenta()
        CuentaContable.objects.filter(pk=cuenta.pk).update(estado_registro="I")
        cuenta.estado_registro = "A"
        with self.assertRaises(ValidationError):
            habilitar_centro(cuenta, "ADM", date(2026, 6, 1))
        self.assertEqual(HabilitacionCuentaCentro.objects.count(), 0)

    def test_gasto_presupuestable_y_presupuesto_exigen_habilitacion(self):
        gasto = self.crear_cuenta(presupuestable=True)
        cuenta_regular = self.crear_cuenta()

        with self.assertRaises(ValidationError):
            validar_centro_para_operacion(
                cuenta=gasto,
                codigo_centro=None,
                fecha_operacion=date(2026, 6, 1),
            )

        with self.assertRaises(ValidationError):
            validar_centro_para_operacion(
                cuenta=cuenta_regular,
                codigo_centro=None,
                fecha_operacion=date(2026, 6, 1),
                es_presupuesto=True,
            )

        with self.assertRaises(ValidationError):
            validar_centro_para_operacion(
                cuenta=cuenta_regular,
                codigo_centro="ADM",
                fecha_operacion=date(2026, 6, 1),
            )

        habilitar_centro(gasto, "ADM", date(2026, 6, 1))
        self.assertEqual(
            validar_centro_para_operacion(
                cuenta=gasto,
                codigo_centro="ADM",
                fecha_operacion=date(2026, 6, 1),
            ).codigo_centro,
            "ADM",
        )

    def test_rechaza_centros_inactivos_y_de_otra_empresa_en_operaciones(self):
        cuenta = self.crear_cuenta()

        for codigo_centro in ("INA", "XTR"):
            with (
                self.subTest(codigo_centro=codigo_centro),
                self.assertRaises(ValidationError),
            ):
                validar_centro_para_operacion(
                    cuenta=cuenta,
                    codigo_centro=codigo_centro,
                    fecha_operacion=date(2026, 6, 1),
                )

    def test_valida_asignacion_mensual_y_devuelve_el_centro_habilitado(self):
        cuenta = self.crear_cuenta(presupuestable=True)
        habilitar_centro(cuenta, "ADM", date(2026, 6, 1))

        centro = validar_asignacion_mensual(
            cuenta=cuenta,
            codigo_centro="ADM",
            fecha_operacion=date(2026, 6, 1),
            mes=12,
            importe=Decimal("12000.00"),
            codigo_base_pcge="6211",
            tiene_detalle_empresarial=True,
        )

        self.assertEqual(centro.codigo_centro, "ADM")

    def test_rechaza_mes_importe_base_o_detalle_invalido(self):
        cuenta = self.crear_cuenta(presupuestable=True)
        habilitar_centro(cuenta, "ADM", date(2026, 6, 1))
        entrada = {
            "cuenta": cuenta,
            "codigo_centro": "ADM",
            "fecha_operacion": date(2026, 6, 1),
            "mes": 1,
            "importe": Decimal("0.00"),
            "codigo_base_pcge": "6211",
            "tiene_detalle_empresarial": True,
        }

        invalidos = (
            {"mes": 0},
            {"mes": 13},
            {"mes": True},
            {"importe": Decimal("-0.01")},
            {"importe": Decimal("1.001")},
            {"importe": Decimal("10000000000000000.00")},
            {"importe": 1.0},
            {"codigo_base_pcge": "1041"},
            {"tiene_detalle_empresarial": False},
        )

        for cambio in invalidos:
            with self.subTest(cambio=cambio), self.assertRaises(ValidationError):
                validar_asignacion_mensual(**(entrada | cambio))


class HabilitacionesCuentaCentroConcurrenciaTests(TransactionTestCase):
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

    def test_dos_habilitaciones_simultaneas_conservan_una_sola_relacion(self):
        plan = PlanContable.objects.create(
            codigo_empresa="EMP-CONCURRENTE",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )
        with connection.cursor() as cursor:
            cursor.execute(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s)",
                ["EMP-CONCURRENTE", "ADM", "Administración", "A"],
            )

        nodo = NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")
        cuenta = CuentaContable.objects.create(
            codigo_cuenta="6211001",
            nombre_cuenta="Sueldos",
            naturaleza="D",
            nodo_pcge=nodo,
            plan=plan,
            estado_registro="A",
            fecha_inicio=date(2026, 1, 1),
        )
        barrera = Barrier(2)

        def habilitar():
            connections.close_all()
            try:
                barrera.wait(timeout=10)
                habilitar_centro(cuenta, "ADM", date(2026, 6, 1))
                return "habilitado"
            except ValidationError:
                return "duplicado"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            resultados = list(ejecutor.map(lambda _: habilitar(), range(2)))

        self.assertCountEqual(resultados, ["habilitado", "duplicado"])
        self.assertEqual(HabilitacionCuentaCentro.objects.count(), 1)
