"""Alta de cuentas reales, aislamiento y unicidad concurrente."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier

from django.core.exceptions import ValidationError
from django.db import IntegrityError, connections, transaction
from django.test import TestCase, TransactionTestCase
from django.utils.timezone import localdate

from apps.estructura_contable.cuentas import crear_cuenta
from apps.estructura_contable.models import (
    CuentaContable,
    EventoAuditoria,
    NodoPcge,
    PlanContable,
)


def preparar_plan(codigo_empresa="EMP-CUENTA"):
    return PlanContable.objects.create(
        codigo_empresa=codigo_empresa,
        codigo_plan="GENERAL",
        codigo_tipo_plan="01",
        nombre_plan="Plan de prueba",
        fecha_inicio=date(2026, 1, 1),
    )


def datos_cuenta(plan, **cambios):
    datos = {
        "codigo_empresa": plan.codigo_empresa,
        "id_plan": plan.pk,
        "codigo_usuario": "usuario-prueba",
        "codigo_cuenta": "6211001",
        "nombre_cuenta": "Sueldos",
        "codigo_pcge": "6211",
        "naturaleza": "D",
        "fecha_inicio": plan.fecha_inicio,
    }
    datos.update(cambios)
    return datos


class AltaCuentaTests(TestCase):
    def setUp(self):
        self.plan = preparar_plan()
        self.nodo = NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")

    def test_alta_con_uuid_estado_activo_y_referencia_persistida(self):
        cuenta = crear_cuenta(**datos_cuenta(self.plan))
        cuenta.refresh_from_db()
        self.assertEqual(cuenta.estado_registro, "A")
        self.assertEqual(cuenta.codigo_cuenta, "6211001")
        self.assertEqual(cuenta.nodo_pcge, self.nodo)
        self.assertEqual(cuenta.plan, self.plan)
        self.assertIsNotNone(cuenta.pk)

    def test_alta_registra_actor_instante_y_campos_de_negocio_en_auditoria(self):
        cuenta = crear_cuenta(**datos_cuenta(self.plan))

        evento = EventoAuditoria.objects.get(
            entidad="CUENTA", identificador_registro=cuenta.pk
        )

        self.assertEqual(evento.accion, "CREAR")
        self.assertEqual(evento.codigo_usuario, "usuario-prueba")
        self.assertIsNotNone(evento.creado_en)
        self.assertEqual(evento.cambios["codigo_cuenta"], cuenta.codigo_cuenta)
        self.assertNotIn("contrasena", evento.cambios)

    def test_alta_sin_actor_no_persiste_cuenta_ni_evento(self):
        with self.assertRaises(ValidationError):
            crear_cuenta(**datos_cuenta(self.plan, codigo_usuario=" "))

        self.assertFalse(CuentaContable.objects.exists())
        self.assertFalse(EventoAuditoria.objects.exists())

    def test_duplicado_produce_error_util_sin_alta_parcial(self):
        crear_cuenta(**datos_cuenta(self.plan))
        with self.assertRaisesMessage(ValidationError, "ya existe"):
            crear_cuenta(**datos_cuenta(self.plan))
        self.assertEqual(CuentaContable.objects.count(), 1)

    def test_codigo_de_texto_hasta_24_digitos_y_prefijo_compatible(self):
        for codigo in (
            "",
            "6211ABC",
            "6311001",
            "6211" + "0" * 21,
            "6211" + "0" * 20 + "1",
            6211001,
        ):
            with self.subTest(codigo=codigo), self.assertRaises(ValidationError):
                crear_cuenta(**datos_cuenta(self.plan, codigo_cuenta=codigo))
        cuenta = crear_cuenta(
            **datos_cuenta(self.plan, codigo_cuenta="6211" + "0" * 20)
        )
        self.assertEqual(len(cuenta.codigo_cuenta), 24)

    def test_conserva_ceros_iniciales(self):
        NodoPcge.objects.create(codigo_pcge="01", descripcion="Referencia de prueba")
        cuenta = crear_cuenta(
            **datos_cuenta(self.plan, codigo_pcge="01", codigo_cuenta="01001")
        )
        self.assertEqual(cuenta.codigo_cuenta, "01001")

    def test_rechaza_plan_ajeno_naturaleza_fechas_y_referencia_invalida(self):
        invalidos = (
            {"codigo_empresa": "OTRA"},
            {"codigo_pcge": "9999"},
            {"naturaleza": "X"},
            {"fecha_fin": self.plan.fecha_inicio - timedelta(days=1)},
            {"imputable": False, "presupuestable": True},
        )
        for cambio in invalidos:
            with self.subTest(cambio=cambio), self.assertRaises(ValidationError):
                crear_cuenta(**datos_cuenta(self.plan, **cambio))
        self.assertEqual(CuentaContable.objects.count(), 0)

    def test_rechaza_vigencia_de_cuenta_fuera_del_plan_o_invertida(self):
        self.plan.fecha_fin = date(2026, 12, 31)
        self.plan.save(update_fields=["fecha_fin"])
        invalidos = (
            {"fecha_inicio": self.plan.fecha_inicio - timedelta(days=1)},
            {"fecha_fin": self.plan.fecha_fin + timedelta(days=1)},
            {"fecha_inicio": date(2026, 6, 1), "fecha_fin": date(2026, 5, 31)},
        )
        for cambio in invalidos:
            with self.subTest(cambio=cambio), self.assertRaises(ValidationError):
                crear_cuenta(**datos_cuenta(self.plan, **cambio))
        self.assertEqual(CuentaContable.objects.count(), 0)

    def test_no_permite_imputar_directamente_la_base_pcge(self):
        with self.assertRaises(ValidationError):
            crear_cuenta(**datos_cuenta(self.plan, codigo_cuenta="6211"))

    def test_padre_agrupador_del_mismo_plan_y_vigencia(self):
        padre = crear_cuenta(
            **datos_cuenta(self.plan, codigo_cuenta="6211", imputable=False)
        )
        hija = crear_cuenta(**datos_cuenta(self.plan, id_padre=padre.pk))
        self.assertEqual(hija.padre, padre)
        otro = preparar_plan("OTRA")
        with self.assertRaises(ValidationError):
            crear_cuenta(**datos_cuenta(otro, id_padre=padre.pk))
        with self.assertRaises(ValidationError):
            crear_cuenta(
                **datos_cuenta(self.plan, codigo_cuenta="6211002", id_padre=hija.pk)
            )

    def test_padre_debe_ser_activo_y_cubrir_vigencia_de_hija(self):
        padre = crear_cuenta(
            **datos_cuenta(
                self.plan,
                codigo_cuenta="6211",
                imputable=False,
                fecha_fin=date(2026, 6, 30),
            )
        )
        with self.assertRaises(ValidationError):
            crear_cuenta(
                **datos_cuenta(
                    self.plan,
                    codigo_cuenta="6211002",
                    id_padre=padre.pk,
                    fecha_inicio=date(2026, 7, 1),
                )
            )

        CuentaContable.objects.filter(pk=padre.pk).update(estado_registro="I")
        with self.assertRaises(ValidationError):
            crear_cuenta(
                **datos_cuenta(self.plan, codigo_cuenta="6211003", id_padre=padre.pk)
            )

    def test_cuenta_agrupadora_no_admite_centro_ni_presupuesto(self):
        for cambio in (
            {"requiere_centro": True},
            {"presupuestable": True},
        ):
            with self.subTest(cambio=cambio), self.assertRaises(ValidationError):
                crear_cuenta(
                    **datos_cuenta(
                        self.plan,
                        codigo_cuenta="6211",
                        imputable=False,
                        **cambio,
                    )
                )
        self.assertEqual(CuentaContable.objects.count(), 0)

    def test_plan_inactivo_o_vencido_no_admite_altas(self):
        for cambios in (
            {"estado_registro": "I"},
            {"fecha_fin": localdate() - timedelta(days=1)},
        ):
            PlanContable.objects.filter(pk=self.plan.pk).update(**cambios)
            with self.assertRaises(ValidationError):
                crear_cuenta(**datos_cuenta(self.plan))
            PlanContable.objects.filter(pk=self.plan.pk).update(
                estado_registro="A", fecha_fin=None
            )

    def test_db_impide_codigos_invalidos_y_cuenta_huerfana(self):
        cuenta = crear_cuenta(**datos_cuenta(self.plan))
        with self.assertRaises(IntegrityError), transaction.atomic():
            CuentaContable.objects.filter(pk=cuenta.pk).update(codigo_cuenta="X")


class AltaCuentaConcurrenciaTests(TransactionTestCase):
    def test_dos_altas_simultaneas_no_duplican_codigo_en_el_plan(self):
        plan = preparar_plan()
        NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")
        barrera = Barrier(2)

        def crear():
            connections.close_all()
            try:
                barrera.wait(timeout=10)
                crear_cuenta(**datos_cuenta(plan))
                return "creada"
            except ValidationError:
                return "duplicada"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            resultados = list(ejecutor.map(lambda _: crear(), range(2)))
        self.assertCountEqual(resultados, ["creada", "duplicada"])
        self.assertEqual(CuentaContable.objects.count(), 1)
