"""Techos, importes exactos, aislamiento, auditoria y carreras PostgreSQL."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from threading import Barrier
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.exceptions import ValidationError
from django.db import (
    DatabaseError,
    IntegrityError,
    connection,
    connections,
    transaction,
)
from django.test import (
    Client,
    SimpleTestCase,
    TestCase,
    TransactionTestCase,
    override_settings,
)
from django.urls import reverse

from apps.estructura_contable import asignaciones, auditoria, transiciones_presupuesto
from apps.estructura_contable.asignaciones_views import GuardarAsignacionSerializer
from apps.estructura_contable.models import (
    AsignacionMensual,
    CuentaContable,
    EventoAuditoria,
    HabilitacionCuentaCentro,
    NodoPcge,
    PlanContable,
    Presupuesto,
    TechoPresupuesto,
)
from apps.portal_comun.models import (
    AsignacionEmpresa,
    EmpresaComun,
    UsuarioAdministrado,
)

DDL_CENTROS = (
    'CREATE TABLE "F1M_CENTRO_COSTO" ('
    '"EmpCod" varchar(64) NOT NULL, "CcoCod" varchar(24) NOT NULL, '
    '"CcoNom" text NOT NULL, "CcoPadCod" varchar(24), '
    '"CcoEstReg" varchar(1) NOT NULL, PRIMARY KEY ("EmpCod", "CcoCod"))'
)


def preparar_datos():
    """Prepara referencias persistidas; los servicios operan sobre estas filas."""
    with connection.cursor() as cursor:
        cursor.execute(DDL_CENTROS)
        cursor.executemany(
            'INSERT INTO "F1M_CENTRO_COSTO" '
            '("EmpCod", "CcoCod", "CcoNom", "CcoEstReg") VALUES (%s, %s, %s, %s)',
            [
                ("EMP-01", "ADM", "Administracion", "A"),
                ("EMP-01", "VEN", "Ventas", "A"),
                ("EMP-01", "INA", "Inactivo", "I"),
                ("EMP-02", "OTRO", "Ajeno", "A"),
            ],
        )
    plan = PlanContable.objects.create(
        codigo_empresa="EMP-01",
        codigo_plan="GENERAL",
        nombre_plan="General",
        codigo_tipo_plan="01",
        fecha_inicio=date(2026, 1, 1),
    )
    nodo = NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")
    cuentas = []
    for numero in (1, 2):
        cuenta = CuentaContable.objects.create(
            plan=plan,
            codigo_cuenta=f"621100{numero}",
            nombre_cuenta=f"Sueldos {numero}",
            nodo_pcge=nodo,
            naturaleza="D",
            presupuestable=True,
            requiere_centro=True,
            fecha_inicio=date(2026, 1, 1),
        )
        HabilitacionCuentaCentro.objects.create(
            plan=plan, cuenta=cuenta, codigo_centro="ADM"
        )
        cuentas.append(cuenta)
    presupuesto = Presupuesto.objects.create(
        plan=plan, codigo_presupuesto="PRE-2026", anio=2026
    )
    techo = TechoPresupuesto.objects.create(
        presupuesto=presupuesto, codigo_centro="ADM", importe_anual=Decimal("100.00")
    )
    return plan, presupuesto, techo, cuentas


def contexto(plan, presupuesto):
    return {
        "codigo_empresa": plan.codigo_empresa,
        "id_plan": plan.pk,
        "id_presupuesto": presupuesto.pk,
        "codigo_usuario": "analista",
    }


class ImporteExactoTests(SimpleTestCase):
    def test_rechaza_numeros_json_no_finitos_y_redondeo_silencioso(self):
        for valor in (
            0.1,
            100,
            True,
            "NaN",
            "Infinity",
            "-0.01",
            "1.001",
            "10000000000000000.00",
        ):
            with self.subTest(valor=valor):
                entrada = GuardarAsignacionSerializer(data={"importe": valor})
                self.assertFalse(entrada.is_valid())
        entrada = GuardarAsignacionSerializer(data={"importe": "9999999999999999.99"})
        self.assertTrue(entrada.is_valid())
        self.assertEqual(
            entrada.validated_data["importe"], Decimal("9999999999999999.99")
        )

    def test_servicio_rechaza_float_y_decimales_no_finitos(self):
        for importe in (
            0.1,
            Decimal("NaN"),
            Decimal("Infinity"),
            Decimal("-0.01"),
            Decimal("0.001"),
        ):
            with self.subTest(importe=importe), self.assertRaises(ValidationError):
                asignaciones.validar_importe(importe)


class AsignacionServicioTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.plan, cls.presupuesto, cls.techo, cls.cuentas = preparar_datos()

    def guardar(self, importe, mes=1, cuenta=None):
        return asignaciones.guardar_asignacion(
            **contexto(self.plan, self.presupuesto),
            id_techo=self.techo.pk,
            id_cuenta=(cuenta or self.cuentas[0]).pk,
            mes=mes,
            importe=Decimal(importe),
        )

    def test_aprobar_revalida_contenido_y_anular_audita_motivo(self):
        self.guardar("25.00")
        aprobada = transiciones_presupuesto.aprobar_presupuesto(
            **contexto(self.plan, self.presupuesto)
        )
        self.assertEqual(aprobada.estado_presupuesto, "APR")
        evento_aprobacion = EventoAuditoria.objects.get(
            entidad="PRESUPUESTO", accion="APROBAR"
        )
        self.assertEqual(evento_aprobacion.codigo_usuario, "analista")
        self.assertIsNotNone(evento_aprobacion.creado_en)

        anulada = transiciones_presupuesto.anular_presupuesto(
            **contexto(self.plan, self.presupuesto), motivo="Ajuste de planificación"
        )
        self.assertEqual(anulada.estado_presupuesto, "ANU")
        evento_anulacion = EventoAuditoria.objects.get(
            entidad="PRESUPUESTO", accion="ANULAR"
        )
        self.assertEqual(evento_anulacion.motivo, "Ajuste de planificación")
        self.assertEqual(evento_anulacion.codigo_usuario, "analista")

    def test_aprobar_rechaza_borrador_sin_asignaciones_y_no_lo_modifica(self):
        with self.assertRaises(ValidationError):
            transiciones_presupuesto.aprobar_presupuesto(
                **contexto(self.plan, self.presupuesto)
            )
        self.presupuesto.refresh_from_db()
        self.assertEqual(self.presupuesto.estado_presupuesto, "BOR")
        self.assertFalse(EventoAuditoria.objects.exists())

    def test_no_anula_borrador_ni_crea_evento(self):
        with self.assertRaises(asignaciones.ErrorAsignacion) as error:
            transiciones_presupuesto.anular_presupuesto(
                **contexto(self.plan, self.presupuesto), motivo="Motivo de prueba"
            )
        self.assertEqual(error.exception.codigo, "TRANSICION_NO_PERMITIDA")
        self.assertFalse(EventoAuditoria.objects.exists())

    def test_anulacion_exige_motivo_y_no_altera_aprobado(self):
        self.presupuesto.estado_presupuesto = "APR"
        self.presupuesto.save(update_fields=["estado_presupuesto"])
        with self.assertRaises(ValidationError):
            transiciones_presupuesto.anular_presupuesto(
                **contexto(self.plan, self.presupuesto), motivo="  "
            )
        self.presupuesto.refresh_from_db()
        self.assertEqual(self.presupuesto.estado_presupuesto, "APR")
        self.assertFalse(EventoAuditoria.objects.exists())

    def test_suma_exacta_reemplazo_y_reintento_sin_duplicados(self):
        primera, creada = self.guardar("0.10")
        self.assertTrue(creada)
        self.guardar("0.20", mes=2)
        total = asignaciones.techos_con_totales(self.presupuesto).get(pk=self.techo.pk)
        self.assertEqual(total.total_asignado, Decimal("0.30"))
        self.assertEqual(total.saldo_disponible, Decimal("99.70"))
        repetida, creada = self.guardar("0.10")
        self.assertFalse(creada)
        self.assertEqual(repetida.pk, primera.pk)
        self.assertEqual(EventoAuditoria.objects.count(), 2)
        self.guardar("99.80")
        self.assertEqual(
            asignaciones.techos_con_totales(self.presupuesto)
            .get(pk=self.techo.pk)
            .total_asignado,
            Decimal("100.00"),
        )
        self.assertEqual(AsignacionMensual.objects.count(), 2)

    def test_superar_techo_no_modifica_asignacion_ni_auditoria(self):
        self.guardar("80.00")
        with self.assertRaises(asignaciones.ErrorAsignacion) as error:
            self.guardar("21.00", mes=2)
        self.assertEqual(error.exception.codigo, "TECHO_EXCEDIDO")
        self.assertEqual(AsignacionMensual.objects.count(), 1)
        self.assertEqual(EventoAuditoria.objects.count(), 1)

    def test_reduccion_de_techo_respeta_suma_ya_asignada(self):
        self.guardar("80.00")
        with self.assertRaises(asignaciones.ErrorAsignacion):
            asignaciones.actualizar_techo(
                **contexto(self.plan, self.presupuesto),
                id_techo=self.techo.pk,
                importe_anual=Decimal("79.99"),
            )
        self.techo.refresh_from_db()
        self.assertEqual(self.techo.importe_anual, Decimal("100.00"))
        asignaciones.actualizar_techo(
            **contexto(self.plan, self.presupuesto),
            id_techo=self.techo.pk,
            importe_anual=Decimal("80.00"),
        )
        self.techo.refresh_from_db()
        self.assertEqual(self.techo.importe_anual, Decimal("80.00"))

    def test_creacion_techo_unico_centro_valido_y_auditado(self):
        techo = asignaciones.crear_techo(
            **contexto(self.plan, self.presupuesto),
            codigo_centro="VEN",
            importe_anual=Decimal("50.00"),
        )
        evento = EventoAuditoria.objects.get(identificador_registro=techo.pk)
        self.assertEqual(evento.codigo_usuario, "analista")
        self.assertEqual(evento.cambios["importe_anual"], "50.00")
        self.assertIsNotNone(evento.creado_en)
        for codigo in ("VEN", "INA", "OTRO"):
            with (
                self.subTest(codigo=codigo),
                self.assertRaises((asignaciones.ErrorAsignacion, ValidationError)),
            ):
                asignaciones.crear_techo(
                    **contexto(self.plan, self.presupuesto),
                    codigo_centro=codigo,
                    importe_anual=Decimal("5.00"),
                )

    def test_aprobado_o_anulado_rechaza_todas_las_escrituras(self):
        for estado in ("APR", "ANU"):
            Presupuesto.objects.filter(pk=self.presupuesto.pk).update(
                estado_presupuesto=estado
            )
            operaciones = (
                lambda: self.guardar("10.00"),
                lambda: asignaciones.crear_techo(
                    **contexto(self.plan, self.presupuesto),
                    codigo_centro="VEN",
                    importe_anual=Decimal("10.00"),
                ),
                lambda: asignaciones.actualizar_techo(
                    **contexto(self.plan, self.presupuesto),
                    id_techo=self.techo.pk,
                    importe_anual=Decimal("10.00"),
                ),
            )
            for operacion in operaciones:
                with self.assertRaises(asignaciones.ErrorAsignacion) as error:
                    operacion()
                self.assertEqual(error.exception.codigo, "PRESUPUESTO_NO_EDITABLE")
        self.assertEqual(EventoAuditoria.objects.count(), 0)

    def test_nueva_version_no_copia_techos_ni_asignaciones_y_conserva_anulada(self):
        asignacion, creada = self.guardar("25.50", mes=3)
        self.assertTrue(creada)

        Presupuesto.objects.filter(pk=self.presupuesto.pk).update(
            estado_presupuesto="APR"
        )
        Presupuesto.objects.filter(pk=self.presupuesto.pk).update(
            estado_presupuesto="ANU"
        )
        nueva_version = Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2026-V2",
            anio=self.presupuesto.anio,
            version=2,
            codigo_moneda=self.presupuesto.codigo_moneda,
            estado_presupuesto="BOR",
        )

        self.presupuesto.refresh_from_db()
        self.assertEqual(self.presupuesto.estado_presupuesto, "ANU")
        self.assertEqual(
            TechoPresupuesto.objects.filter(presupuesto=self.presupuesto).count(), 1
        )
        self.assertEqual(
            list(
                AsignacionMensual.objects.filter(
                    techo__presupuesto=self.presupuesto
                ).values_list("pk", "importe")
            ),
            [(asignacion.pk, Decimal("25.50"))],
        )
        self.assertEqual(nueva_version.estado_presupuesto, "BOR")
        self.assertEqual(
            TechoPresupuesto.objects.filter(presupuesto=nueva_version).count(), 0
        )
        self.assertEqual(
            AsignacionMensual.objects.filter(techo__presupuesto=nueva_version).count(),
            0,
        )

    def test_cuenta_habilitacion_y_vigencia_se_leen_de_la_base(self):
        HabilitacionCuentaCentro.objects.filter(cuenta=self.cuentas[0]).update(
            estado_registro="I"
        )
        with self.assertRaises(ValidationError):
            self.guardar("1.00")
        HabilitacionCuentaCentro.objects.filter(cuenta=self.cuentas[0]).update(
            estado_registro="A"
        )
        CuentaContable.objects.filter(pk=self.cuentas[0].pk).update(
            fecha_inicio=date(2026, 2, 1)
        )
        with self.assertRaises(ValidationError):
            self.guardar("1.00", mes=1)
        self.guardar("1.00", mes=2)
        CuentaContable.objects.filter(pk=self.cuentas[0].pk).update(estado_registro="I")
        with self.assertRaises(ValidationError):
            self.guardar("1.00", mes=3)

    def test_rechaza_base_sin_detalle_empresarial(self):
        cuenta_base = CuentaContable.objects.create(
            plan=self.plan,
            codigo_cuenta="6211",
            nombre_cuenta="Base sin detalle",
            nodo_pcge=self.cuentas[0].nodo_pcge,
            naturaleza="D",
            presupuestable=True,
            requiere_centro=True,
            fecha_inicio=date(2026, 1, 1),
        )
        HabilitacionCuentaCentro.objects.create(
            plan=self.plan,
            cuenta=cuenta_base,
            codigo_centro="ADM",
        )

        with self.assertRaises(ValidationError):
            self.guardar("1.00", cuenta=cuenta_base)

        self.assertEqual(AsignacionMensual.objects.count(), 0)
        self.assertEqual(EventoAuditoria.objects.count(), 0)

    def test_rechaza_centro_ajeno_y_cuenta_sin_habilitacion(self):
        cuenta_sin_habilitacion = self.cuentas[1]
        HabilitacionCuentaCentro.objects.filter(
            cuenta=cuenta_sin_habilitacion,
            codigo_centro="ADM",
        ).delete()

        with self.assertRaises(ValidationError):
            self.guardar("1.00", cuenta=cuenta_sin_habilitacion)

        self.techo.codigo_centro = "OTRO"
        self.techo.save(update_fields=["codigo_centro"])

        with self.assertRaises(ValidationError):
            self.guardar("1.00")

        self.assertEqual(AsignacionMensual.objects.count(), 0)
        self.assertEqual(EventoAuditoria.objects.count(), 0)

    def test_meses_extremos_y_valores_invalidos(self):
        self.guardar("0.00", mes=1)
        self.guardar("0.00", mes=12)
        for mes in (0, 13, True):
            with self.subTest(mes=mes), self.assertRaises(ValidationError):
                self.guardar("1.00", mes=mes)

    def test_fallo_de_auditoria_revierte_el_cambio(self):
        with (
            patch.object(
                auditoria,
                "registrar_evento",
                side_effect=DatabaseError("fallo interno"),
            ),
            self.assertRaises(DatabaseError),
        ):
            self.guardar("1.00")
        self.assertEqual(AsignacionMensual.objects.count(), 0)

    def test_restricciones_db_de_unicidad_mes_y_no_negativos(self):
        self.guardar("1.00")
        with self.assertRaises(IntegrityError), transaction.atomic():
            AsignacionMensual.objects.create(
                techo=self.techo, cuenta=self.cuentas[0], mes=1, importe=Decimal("1.00")
            )
        for mes, importe in (
            (13, Decimal("1.00")),
            (2, Decimal("-1.00")),
            (2, Decimal("NaN")),
        ):
            with (
                self.subTest(mes=mes, importe=importe),
                self.assertRaises((IntegrityError, ValidationError)),
                transaction.atomic(),
            ):
                AsignacionMensual.objects.create(
                    techo=self.techo, cuenta=self.cuentas[0], mes=mes, importe=importe
                )

    def test_auditoria_postgresql_no_se_puede_editar_ni_borrar(self):
        if connection.vendor != "postgresql":
            self.skipTest("La proteccion por trigger se verifica en PostgreSQL.")
        self.guardar("1.00")
        for operacion in (
            lambda: EventoAuditoria.objects.update(accion="ALTERADA"),
            lambda: EventoAuditoria.objects.all().delete(),
        ):
            with self.assertRaises(DatabaseError), transaction.atomic():
                operacion()
        self.assertEqual(EventoAuditoria.objects.count(), 1)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AsignacionApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")
        with connection.cursor() as cursor:
            cursor.execute(sql)
        cls.plan, cls.presupuesto, cls.techo, cls.cuentas = preparar_datos()
        cls.clave = "Asignacion-Prueba-45"
        for codigo, rol in (
            ("jefatura", "ADM"),
            ("analista", "USR"),
            ("externo", "USR"),
        ):
            UsuarioAdministrado.objects.create(
                codigo_usuario=codigo,
                nombre_usuario=codigo,
                nombre_completo=codigo,
                rol_usuario=rol,
                hash_contrasena=make_password(cls.clave),
            )
        for codigo in ("EMP-01", "EMP-02"):
            EmpresaComun.objects.create(
                codigo_empresa=codigo,
                razon_social=codigo,
                ruc="20100000001" if codigo == "EMP-01" else "20100000002",
                empresa_prueba="S",
            )
        for codigo in ("jefatura", "analista"):
            AsignacionEmpresa.objects.create(
                codigo_usuario=codigo, codigo_empresa="EMP-01"
            )
        cls.plan_ajeno = PlanContable.objects.create(
            codigo_empresa="EMP-02",
            codigo_plan="GENERAL",
            nombre_plan="General ajeno",
            codigo_tipo_plan="01",
            fecha_inicio=date(2026, 1, 1),
        )
        cls.cuenta_ajena = CuentaContable.objects.create(
            plan=cls.plan_ajeno,
            codigo_cuenta="6211001",
            nombre_cuenta="Ajena",
            nodo_pcge=cls.cuentas[0].nodo_pcge,
            naturaleza="D",
            presupuestable=True,
            fecha_inicio=date(2026, 1, 1),
        )

    def setUp(self):
        self.cliente = self.iniciar_sesion("analista")
        self.argumentos = ["EMP-01", self.plan.pk, self.presupuesto.pk]
        self.lista = reverse("presupuesto-techos", args=self.argumentos)
        self.detalle = reverse(
            "presupuesto-techo", args=[*self.argumentos, self.techo.pk]
        )
        self.asignaciones = reverse(
            "techo-asignaciones", args=[*self.argumentos, self.techo.pk]
        )
        self.mensual = reverse(
            "techo-asignacion-mes",
            args=[*self.argumentos, self.techo.pk, self.cuentas[0].pk, 1],
        )

    def iniciar_sesion(self, usuario):
        cliente = Client(enforce_csrf_checks=True)
        cliente.get(reverse("portal-csrf"))
        respuesta = cliente.post(
            reverse("portal-sesion"),
            {"nombre_usuario": usuario, "contrasena": self.clave},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
        )
        self.assertEqual(respuesta.status_code, 204)
        return cliente

    def enviar(self, metodo, ruta, datos, cliente=None, **extra):
        cliente = cliente or self.cliente
        return getattr(cliente, metodo)(
            ruta,
            datos,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
            **extra,
        )

    def test_crear_consultar_y_editar_techo_con_totales_decimales(self):
        respuesta = self.enviar(
            "post", self.lista, {"codigo_centro": "VEN", "importe_anual": "150.25"}
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["importe_anual"], "150.25")
        self.assertEqual(respuesta.json()["total_asignado"], "0.00")
        self.assertEqual(respuesta.json()["saldo_disponible"], "150.25")
        editado = self.enviar("patch", self.detalle, {"importe_anual": "110.00"})
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.json()["importe_anual"], "110.00")
        self.assertEqual(len(self.cliente.get(self.lista).json()), 2)
        self.assertEqual(self.cliente.get(self.detalle).status_code, 200)

    def test_put_mensual_es_idempotente_y_devuelve_totales_del_servidor(self):
        primera = self.enviar("put", self.mensual, {"importe": "0.10"})
        self.assertEqual(primera.status_code, 201)
        repetida = self.enviar("put", self.mensual, {"importe": "0.10"})
        self.assertEqual(repetida.status_code, 200)
        self.assertEqual(
            primera.json()["id_asignacion"], repetida.json()["id_asignacion"]
        )
        self.assertEqual(repetida.json()["importe"], "0.10")
        self.assertEqual(len(self.cliente.get(self.asignaciones).json()), 1)
        totales = self.cliente.get(self.detalle).json()
        self.assertEqual(totales["total_asignado"], "0.10")
        self.assertEqual(totales["saldo_disponible"], "99.90")
        self.assertEqual(EventoAuditoria.objects.count(), 1)
        self.assertEqual(EventoAuditoria.objects.get().codigo_usuario, "analista")

    def test_ambos_roles_operan_en_sus_empresas_y_sin_sesion_no_hay_acceso(self):
        for numero, usuario in enumerate(("jefatura", "analista"), start=1):
            cliente = self.iniciar_sesion(usuario)
            ruta = reverse(
                "techo-asignacion-mes",
                args=[*self.argumentos, self.techo.pk, self.cuentas[0].pk, numero],
            )
            self.assertEqual(
                self.enviar(
                    "put", ruta, {"importe": "1.00"}, cliente=cliente
                ).status_code,
                201,
            )
            self.assertEqual(cliente.get(self.lista).status_code, 200)
        for ruta in (self.lista, self.detalle, self.asignaciones):
            self.assertEqual(Client().get(ruta).status_code, 401)

    def test_escrituras_exigen_csrf_y_empresa_autorizada(self):
        sin_csrf = self.cliente.put(
            self.mensual, {"importe": "1.00"}, content_type="application/json"
        )
        self.assertEqual(sin_csrf.status_code, 403)
        externo = self.iniciar_sesion("externo")
        self.assertEqual(
            self.enviar(
                "put", self.mensual, {"importe": "1.00"}, cliente=externo
            ).status_code,
            403,
        )
        contradictoria = self.enviar(
            "put", self.mensual, {"importe": "1.00"}, HTTP_X_EMPRESA_ID="EMP-02"
        )
        self.assertEqual(contradictoria.status_code, 400)
        self.assertEqual(AsignacionMensual.objects.count(), 0)

    def test_rechaza_cuenta_techo_y_plan_cruzados(self):
        ruta = reverse(
            "techo-asignacion-mes",
            args=[*self.argumentos, self.techo.pk, self.cuenta_ajena.pk, 1],
        )
        self.assertEqual(self.enviar("put", ruta, {"importe": "1.00"}).status_code, 404)
        ruta = reverse(
            "presupuesto-techos",
            args=["EMP-01", self.plan_ajeno.pk, self.presupuesto.pk],
        )
        self.assertEqual(self.cliente.get(ruta).status_code, 404)
        otro = Presupuesto.objects.create(
            plan=self.plan, codigo_presupuesto="OTRO", anio=2026, version=2
        )
        ruta = reverse(
            "presupuesto-techo", args=["EMP-01", self.plan.pk, otro.pk, self.techo.pk]
        )
        self.assertEqual(self.cliente.get(ruta).status_code, 404)
        self.assertEqual(AsignacionMensual.objects.count(), 0)

    def test_errores_de_estado_techo_y_duplicado_tienen_codigo_explicito(self):
        duplicado = self.enviar(
            "post", self.lista, {"codigo_centro": "ADM", "importe_anual": "50.00"}
        )
        self.assertEqual(duplicado.status_code, 409)
        self.assertEqual(duplicado.json()["error"]["codigo"], "TECHO_DUPLICADO")
        exceso = self.enviar("put", self.mensual, {"importe": "100.01"})
        self.assertEqual(exceso.status_code, 409)
        self.assertEqual(exceso.json()["error"]["codigo"], "TECHO_EXCEDIDO")
        Presupuesto.objects.filter(pk=self.presupuesto.pk).update(
            estado_presupuesto="APR"
        )
        rechazo = self.enviar("patch", self.detalle, {"importe_anual": "200.00"})
        self.assertEqual(rechazo.status_code, 409)
        self.assertEqual(rechazo.json()["error"]["codigo"], "PRESUPUESTO_NO_EDITABLE")
        self.assertEqual(self.cliente.get(self.detalle).status_code, 200)

    def test_rechaza_importes_inexactos_y_campos_reservados(self):
        for datos in (
            {"importe": 0.1},
            {"importe": "1.001"},
            {"importe": "-1.00"},
            {"importe": "NaN"},
            {"importe": "1.00", "codigo_usuario": "jefatura"},
            {"importe": "1.00", "estado_presupuesto": "APR"},
        ):
            with self.subTest(datos=datos):
                respuesta = self.enviar("put", self.mensual, datos)
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "SOLICITUD_INVALIDA"
                )
        self.assertEqual(EventoAuditoria.objects.count(), 0)

    def test_api_aprueba_revalida_y_anula_con_motivo(self):
        aprobar = reverse("presupuesto-aprobar", args=self.argumentos)
        anular = reverse("presupuesto-anular", args=self.argumentos)
        vacio = self.enviar("post", aprobar, {})
        self.assertEqual(vacio.status_code, 400)
        self.presupuesto.refresh_from_db()
        self.assertEqual(self.presupuesto.estado_presupuesto, "BOR")

        asignacion = self.enviar("put", self.mensual, {"importe": "25.00"})
        self.assertEqual(asignacion.status_code, 201)
        aprobada = self.enviar("post", aprobar, {})
        self.assertEqual(aprobada.status_code, 200)
        self.assertEqual(aprobada.json()["estado_presupuesto"], "APR")
        conflicto = self.enviar("post", aprobar, {})
        self.assertEqual(conflicto.status_code, 409)

        sin_motivo = self.enviar("post", anular, {"motivo": "   "})
        self.assertEqual(sin_motivo.status_code, 400)
        anulada = self.enviar("post", anular, {"motivo": "Corrección anual"})
        self.assertEqual(anulada.status_code, 200)
        self.assertEqual(anulada.json()["estado_presupuesto"], "ANU")
        evento = EventoAuditoria.objects.get(entidad="PRESUPUESTO", accion="ANULAR")
        self.assertEqual(evento.motivo, "Corrección anual")

    def test_api_crea_nuevo_borrador_tras_anular_y_conserva_el_historial(self):
        asignacion = self.enviar("put", self.mensual, {"importe": "25.00"})
        self.assertEqual(asignacion.status_code, 201)

        aprobar = reverse("presupuesto-aprobar", args=self.argumentos)
        aprobada = self.enviar("post", aprobar, {})
        self.assertEqual(aprobada.status_code, 200)
        self.assertEqual(aprobada.json()["estado_presupuesto"], "APR")

        anular = reverse("presupuesto-anular", args=self.argumentos)
        anulada = self.enviar("post", anular, {"motivo": "Corrección de planificación"})
        self.assertEqual(anulada.status_code, 200)
        self.assertEqual(anulada.json()["estado_presupuesto"], "ANU")

        crear = reverse("plan-presupuestos", args=["EMP-01", self.plan.pk])
        respuesta = self.enviar(
            "post",
            crear,
            {
                "codigo_presupuesto": "PRE-2026-CORREGIDO",
                "nombre_presupuesto": "Presupuesto corregido",
                "anio": 2026,
                "version": 2,
            },
        )

        self.assertEqual(respuesta.status_code, 201)
        nuevo = Presupuesto.objects.get(pk=respuesta.json()["id_presupuesto"])
        self.presupuesto.refresh_from_db()
        self.assertEqual((nuevo.estado_presupuesto, nuevo.version), ("BOR", 2))
        self.assertEqual(self.presupuesto.estado_presupuesto, "ANU")
        anterior = AsignacionMensual.objects.get(techo__presupuesto=self.presupuesto)
        self.assertEqual(str(anterior.pk), asignacion.json()["id_asignacion"])
        self.assertEqual(anterior.importe, Decimal("25.00"))
        evento = EventoAuditoria.objects.get(
            entidad="PRESUPUESTO",
            identificador_registro=self.presupuesto.pk,
            accion="ANULAR",
        )
        self.assertEqual(evento.motivo, "Corrección de planificación")
        self.assertFalse(TechoPresupuesto.objects.filter(presupuesto=nuevo).exists())
        self.assertFalse(
            AsignacionMensual.objects.filter(techo__presupuesto=nuevo).exists()
        )

    def test_transiciones_exigen_empresa_autorizada_y_csrf(self):
        aprobar = reverse("presupuesto-aprobar", args=self.argumentos)
        self.assertEqual(
            self.cliente.post(
                aprobar, data={}, content_type="application/json"
            ).status_code,
            403,
        )
        externo = self.iniciar_sesion("externo")
        respuesta = self.enviar("post", aprobar, {}, cliente=externo)
        self.assertEqual(respuesta.status_code, 403)

    def test_codigo_de_centro_se_trata_como_dato_y_no_como_sql(self):
        respuesta = self.enviar(
            "post",
            self.lista,
            {"codigo_centro": "ADM' OR 1=1 --", "importe_anual": "1.00"},
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(TechoPresupuesto.objects.count(), 1)


class AsignacionConcurrenciaTests(TransactionTestCase):
    def setUp(self):
        self.plan, self.presupuesto, self.techo, self.cuentas = preparar_datos()

    def tearDown(self):
        with connection.cursor() as cursor:
            cursor.execute('DROP TABLE "F1M_CENTRO_COSTO"')
        super().tearDown()

    def carrera(self, operaciones):
        barrera = Barrier(2)

        def ejecutar(operacion):
            connections.close_all()
            try:
                barrera.wait(timeout=10)
                return operacion()
            except asignaciones.ErrorAsignacion as error:
                return error.codigo
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            return list(ejecutor.map(ejecutar, operaciones))

    def guardar(self, mes, importe="60.00"):
        return self.guardar_cuenta(self.cuentas[0], mes, importe)

    def guardar_cuenta(self, cuenta, mes, importe="60.00"):
        fila, _ = asignaciones.guardar_asignacion(
            **contexto(self.plan, self.presupuesto),
            id_techo=self.techo.pk,
            id_cuenta=cuenta.pk,
            mes=mes,
            importe=Decimal(importe),
        )
        return str(fila.pk)

    def aprobar(self):
        return transiciones_presupuesto.aprobar_presupuesto(
            **contexto(self.plan, self.presupuesto)
        ).estado_presupuesto

    def test_dos_aprobaciones_simultaneas_solo_transicionan_una_vez(self):
        self.guardar(1, importe="20.00")
        resultados = self.carrera([self.aprobar, self.aprobar])
        self.assertEqual(resultados.count("APR"), 1)
        self.assertEqual(resultados.count("TRANSICION_NO_PERMITIDA"), 1)
        self.presupuesto.refresh_from_db()
        self.assertEqual(self.presupuesto.estado_presupuesto, "APR")
        self.assertEqual(
            EventoAuditoria.objects.filter(
                identificador_registro=self.presupuesto.pk, accion="APROBAR"
            ).count(),
            1,
        )

    def test_dos_meses_no_superan_el_techo_bajo_concurrencia(self):
        resultados = self.carrera([lambda: self.guardar(1), lambda: self.guardar(2)])
        self.assertEqual(resultados.count("TECHO_EXCEDIDO"), 1)
        self.assertEqual(AsignacionMensual.objects.count(), 1)
        self.assertEqual(
            asignaciones.techos_con_totales(self.presupuesto)
            .get(pk=self.techo.pk)
            .total_asignado,
            Decimal("60.00"),
        )

    def test_dos_cuentas_editadas_en_paralelo_respetan_el_techo(self):
        resultados = self.carrera(
            [
                lambda: self.guardar_cuenta(self.cuentas[0], 1),
                lambda: self.guardar_cuenta(self.cuentas[1], 1),
            ]
        )

        self.assertEqual(resultados.count("TECHO_EXCEDIDO"), 1)
        self.assertEqual(AsignacionMensual.objects.count(), 1)
        techo = asignaciones.techos_con_totales(self.presupuesto).get(pk=self.techo.pk)
        self.assertEqual(techo.total_asignado, Decimal("60.00"))
        self.assertLessEqual(techo.total_asignado, techo.importe_anual)

    def test_dos_put_iguales_no_duplican_importe_fila_ni_evento(self):
        resultados = self.carrera([lambda: self.guardar(1), lambda: self.guardar(1)])
        self.assertEqual(resultados[0], resultados[1])
        self.assertEqual(AsignacionMensual.objects.count(), 1)
        self.assertEqual(EventoAuditoria.objects.count(), 1)

    def test_reduccion_de_techo_y_asignacion_concurrente_no_violan_limite(self):
        self.guardar(1, "80.00")

        def reducir():
            asignaciones.actualizar_techo(
                **contexto(self.plan, self.presupuesto),
                id_techo=self.techo.pk,
                importe_anual=Decimal("90.00"),
            )
            return "techo_editado"

        resultados = self.carrera([reducir, lambda: self.guardar(2, "20.00")])
        self.assertTrue(
            "TECHO_INSUFICIENTE" in resultados or "TECHO_EXCEDIDO" in resultados
        )
        techo = asignaciones.techos_con_totales(self.presupuesto).get(pk=self.techo.pk)
        self.assertLessEqual(techo.total_asignado, techo.importe_anual)

    def test_dos_altas_de_techo_mantienen_unicidad(self):
        def crear():
            techo = asignaciones.crear_techo(
                **contexto(self.plan, self.presupuesto),
                codigo_centro="VEN",
                importe_anual=Decimal("1.00"),
            )
            return str(techo.pk)

        resultados = self.carrera([crear, crear])
        self.assertEqual(resultados.count("TECHO_DUPLICADO"), 1)
        self.assertEqual(
            TechoPresupuesto.objects.filter(codigo_centro="VEN").count(), 1
        )
