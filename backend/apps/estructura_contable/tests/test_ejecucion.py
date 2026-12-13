"""Pruebas de consulta mensual de presupuesto, ejecución neta (f2) y diferencia."""

from datetime import date
from decimal import Decimal
from uuid import uuid4

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from apps.estructura_contable import ejecucion
from apps.estructura_contable.models import (
    AsignacionMensual,
    CuentaContable,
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
    '"EmpCod" varchar(64) NOT NULL, '
    '"CcoCod" varchar(24) NOT NULL, '
    '"CcoNom" text NOT NULL, '
    '"CcoPadCod" varchar(24), '
    '"CcoEstReg" varchar(1) NOT NULL, '
    'PRIMARY KEY ("EmpCod", "CcoCod"), '
    "CHECK (\"CcoEstReg\" IN ('A', 'I'))"
    ")"
)

DDL_F2 = (
    "CREATE SCHEMA f2;",
    "CREATE TABLE f2.f2t_asiento_cab ("
    "asiid bigint PRIMARY KEY, "
    "empcod varchar(64) NOT NULL, "
    "placod varchar(24) NOT NULL, "
    "asifec date NOT NULL, "
    "asiest varchar(24) NOT NULL"
    ");",
    "CREATE TABLE f2.f2t_asiento_det ("
    "detid bigserial PRIMARY KEY, "
    "detasiid bigint NOT NULL REFERENCES f2.f2t_asiento_cab(asiid), "
    "cuecod varchar(24) NOT NULL, "
    "ccocod varchar(24) NOT NULL, "
    "detdeb numeric(18, 2) DEFAULT 0, "
    "dethab numeric(18, 2) DEFAULT 0"
    ");",
)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class EjecucionMensualApiTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        with connection.cursor() as cursor:
            cursor.execute(DDL_CENTROS)

    @classmethod
    def tearDownClass(cls):
        with connection.cursor() as cursor:
            cursor.execute('DROP TABLE IF EXISTS "F1M_CENTRO_COSTO"')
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

        cls.contrasena = "Ejecucion-Mensual-49"
        for codigo, rol in (("analista-eje", "USR"), ("externo-eje", "USR")):
            UsuarioAdministrado.objects.create(
                codigo_usuario=codigo,
                nombre_usuario=codigo,
                nombre_completo=codigo,
                rol_usuario=rol,
                hash_contrasena=make_password(cls.contrasena),
            )
        for codigo, ruc in (("EMP-01", "20100000001"), ("EMP-02", "20100000002")):
            EmpresaComun.objects.create(
                codigo_empresa=codigo,
                razon_social=f"Empresa {codigo}",
                ruc=ruc,
                empresa_prueba="S",
            )
        AsignacionEmpresa.objects.create(
            codigo_usuario="analista-eje",
            codigo_empresa="EMP-01",
        )
        AsignacionEmpresa.objects.create(
            codigo_usuario="externo-eje",
            codigo_empresa="EMP-02",
        )

        cls.plan = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan general",
            fecha_inicio=date(2026, 1, 1),
        )
        cls.plan_otro = PlanContable.objects.create(
            codigo_empresa="EMP-02",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan ajeno",
            fecha_inicio=date(2026, 1, 1),
        )
        cls.nodo_gasto = NodoPcge.objects.create(
            codigo_pcge="6361",
            descripcion="Energía eléctrica",
        )
        cls.nodo_ingreso = NodoPcge.objects.create(
            codigo_pcge="7011",
            descripcion="Mercaderías",
        )
        cls.cuenta = CuentaContable.objects.create(
            id_cuenta=uuid4(),
            plan=cls.plan,
            codigo_cuenta="6361001",
            nombre_cuenta="Consumo eléctrico",
            nodo_pcge=cls.nodo_gasto,
            naturaleza="D",
            imputable=True,
            requiere_centro=True,
            presupuestable=True,
            fecha_inicio=date(2026, 1, 1),
        )
        cls.cuenta_acreedora = CuentaContable.objects.create(
            id_cuenta=uuid4(),
            plan=cls.plan,
            codigo_cuenta="7011001",
            nombre_cuenta="Ventas locales",
            nodo_pcge=cls.nodo_ingreso,
            naturaleza="A",
            imputable=True,
            requiere_centro=True,
            presupuestable=True,
            fecha_inicio=date(2026, 1, 1),
        )
        cls.presupuesto_apr = Presupuesto.objects.create(
            plan=cls.plan,
            codigo_presupuesto="PRE-2026-V1",
            nombre_presupuesto="Presupuesto 2026",
            anio=2026,
            version=1,
            codigo_moneda="PEN",
            estado_presupuesto="APR",
        )
        cls.techo_adm = TechoPresupuesto.objects.create(
            presupuesto=cls.presupuesto_apr,
            codigo_centro="ADM",
            importe_anual=Decimal("12000.00"),
        )
        AsignacionMensual.objects.create(
            techo=cls.techo_adm,
            cuenta=cls.cuenta,
            mes=1,
            importe=Decimal("1000.00"),
        )
        AsignacionMensual.objects.create(
            techo=cls.techo_adm,
            cuenta=cls.cuenta_acreedora,
            mes=1,
            importe=Decimal("500.00"),
        )

    def setUp(self):
        with connection.cursor() as cursor:
            cursor.executemany(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s)",
                [
                    ("EMP-01", "ADM", "Administración", "A"),
                    ("EMP-01", "VEN", "Ventas", "A"),
                    ("EMP-02", "ADM", "Administración ajena", "A"),
                ],
            )
        self.cliente = self.iniciar_sesion("analista-eje")
        self.ruta = reverse(
            "plan-ejecucion-mensual",
            args=["EMP-01", self.plan.pk],
        )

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

    def _crear_tablas_f2(self):
        with connection.cursor() as cursor:
            cursor.execute("DROP SCHEMA IF EXISTS f2 CASCADE")
            for sentencia in DDL_F2:
                cursor.execute(sentencia)

    def _registrar_asiento(
        self,
        *,
        asiid,
        empcod="EMP-01",
        placod="GENERAL",
        asifec="2026-01-15",
        asiest="CONTABILIZADO",
        cuecod="6361001",
        ccocod="ADM",
        detdeb="0.00",
        dethab="0.00",
    ):
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO f2.f2t_asiento_cab "
                "(asiid, empcod, placod, asifec, asiest) "
                "VALUES (%s, %s, %s, %s, %s)",
                [asiid, empcod, placod, asifec, asiest],
            )
            cursor.execute(
                "INSERT INTO f2.f2t_asiento_det "
                "(detasiid, cuecod, ccocod, detdeb, dethab) "
                "VALUES (%s, %s, %s, %s, %s)",
                [asiid, cuecod, ccocod, Decimal(detdeb), Decimal(dethab)],
            )

    def test_escenario_hu10_2_calcula_presupuesto_ejecucion_y_diferencia(self):
        self._crear_tablas_f2()
        self._registrar_asiento(
            asiid=1,
            asifec="2026-01-15",
            cuecod="6361001",
            ccocod="ADM",
            detdeb="100.00",
            dethab="0.00",
        )

        respuesta = self.cliente.get(
            self.ruta,
            {
                "id_cuenta": str(self.cuenta.pk),
                "codigo_centro": "ADM",
                "anio": "2026",
                "mes": "1",
            },
            HTTP_X_EMPRESA_ID="EMP-01",
        )

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["codigo_empresa"], "EMP-01")
        self.assertEqual(datos["codigo_plan"], "GENERAL")
        self.assertEqual(datos["codigo_presupuesto"], "PRE-2026-V1")
        self.assertEqual(datos["anio"], 2026)
        self.assertEqual(datos["mes"], 1)
        self.assertEqual(datos["codigo_moneda"], "PEN")
        self.assertEqual(datos["simbolo_moneda"], "S/")
        self.assertEqual(datos["codigo_cuenta"], "6361001")
        self.assertEqual(datos["codigo_centro"], "ADM")
        self.assertTrue(datos["tiene_asignacion"])
        self.assertEqual(datos["presupuestado"], "1000.00")
        self.assertEqual(datos["ejecutado"], "100.00")
        self.assertEqual(datos["diferencia"], "900.00")
        self.assertEqual(datos["cantidad_movimientos"], 1)
        self.assertEqual(datos["origen_ejecucion"], ejecucion.ORIGEN_EJECUCION)
        self.assertEqual(datos["fuente_ejecucion"], ejecucion.FUENTE_EJECUCION)
        self.assertTrue(datos["informativa"])

    def test_extorno_reduce_ejecucion_neta_y_filtra_estado_y_contexto(self):
        self._crear_tablas_f2()
        self._registrar_asiento(
            asiid=10, asifec="2026-01-10", detdeb="100.00", dethab="0.00"
        )
        # Extorno contable en el mismo mes reduce la ejecución neta
        self._registrar_asiento(
            asiid=11, asifec="2026-01-20", detdeb="0.00", dethab="40.00"
        )
        # Movimientos fuera de filtro: estado, mes, centro o empresa distintos
        self._registrar_asiento(
            asiid=12,
            asifec="2026-01-25",
            asiest="BORRADOR",
            detdeb="500.00",
        )
        self._registrar_asiento(asiid=13, asifec="2026-02-05", detdeb="200.00")
        self._registrar_asiento(asiid=14, ccocod="VEN", detdeb="300.00")
        self._registrar_asiento(asiid=15, empcod="EMP-02", detdeb="400.00")

        respuesta = self.cliente.get(
            self.ruta,
            {
                "id_cuenta": str(self.cuenta.pk),
                "codigo_centro": "ADM",
                "anio": "2026",
                "mes": "1",
            },
        )

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["presupuestado"], "1000.00")
        self.assertEqual(datos["ejecutado"], "60.00")
        self.assertEqual(datos["diferencia"], "940.00")
        self.assertEqual(datos["cantidad_movimientos"], 2)

    def test_cuenta_acreedora_calcula_haber_menos_debe_y_sobreejecucion(self):
        self._crear_tablas_f2()
        self._registrar_asiento(
            asiid=20,
            cuecod="7011001",
            detdeb="50.25",
            dethab="675.60",
        )

        respuesta = self.cliente.get(
            self.ruta,
            {
                "id_cuenta": str(self.cuenta_acreedora.pk),
                "codigo_centro": "ADM",
                "anio": "2026",
                "mes": "1",
            },
        )

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["naturaleza"], "A")
        self.assertEqual(datos["presupuestado"], "500.00")
        self.assertEqual(datos["ejecutado"], "625.35")
        self.assertEqual(datos["diferencia"], "-125.35")
        self.assertEqual(datos["cantidad_movimientos"], 1)

    def test_cero_confirmado_cuando_f2_existe_sin_movimientos_ni_asignacion(self):
        self._crear_tablas_f2()

        respuesta = self.cliente.get(
            self.ruta,
            {
                "id_cuenta": str(self.cuenta.pk),
                "codigo_centro": "ADM",
                "anio": "2026",
                "mes": "3",
            },
        )

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertFalse(datos["tiene_asignacion"])
        self.assertEqual(datos["presupuestado"], "0.00")
        self.assertEqual(datos["ejecutado"], "0.00")
        self.assertEqual(datos["diferencia"], "0.00")
        self.assertEqual(datos["cantidad_movimientos"], 0)

    def test_retorna_503_cuando_fuente_f2_no_existe(self):
        with connection.cursor() as cursor:
            cursor.execute("DROP SCHEMA IF EXISTS f2 CASCADE")

        with self.assertLogs("apps.estructura_contable.ejecucion", level="ERROR"):
            respuesta = self.cliente.get(
                self.ruta,
                {
                    "id_cuenta": str(self.cuenta.pk),
                    "codigo_centro": "ADM",
                    "anio": "2026",
                    "mes": "1",
                },
            )

        self.assertEqual(respuesta.status_code, 503)
        error = respuesta.json()["error"]
        self.assertEqual(error["codigo"], "EJECUCION_NO_DISPONIBLE")
        self.assertEqual(
            error["mensaje"],
            "La fuente de ejecución mensual no está disponible en la base de datos.",
        )

    def test_retorna_404_cuando_no_existe_presupuesto_aprobado(self):
        self._crear_tablas_f2()
        Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-2027-BOR",
            anio=2027,
            version=1,
            codigo_moneda="PEN",
            estado_presupuesto="BOR",
        )

        respuesta = self.cliente.get(
            self.ruta,
            {
                "id_cuenta": str(self.cuenta.pk),
                "codigo_centro": "ADM",
                "anio": "2027",
                "mes": "1",
            },
        )

        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(
            respuesta.json()["error"]["codigo"], "PRESUPUESTO_NO_ENCONTRADO"
        )

    def test_autorizacion_y_validacion_de_parametros(self):
        self._crear_tablas_f2()
        parametros_validos = {
            "id_cuenta": str(self.cuenta.pk),
            "codigo_centro": "ADM",
            "anio": "2026",
            "mes": "1",
        }

        sin_sesion = Client().get(self.ruta, parametros_validos)
        self.assertEqual(sin_sesion.status_code, 401)
        self.assertEqual(sin_sesion.json()["error"]["codigo"], "SESION_REQUERIDA")

        ruta_ajena = reverse(
            "plan-ejecucion-mensual", args=["EMP-02", self.plan_otro.pk]
        )
        empresa_ajena = self.cliente.get(ruta_ajena, parametros_validos)
        self.assertEqual(empresa_ajena.status_code, 403)
        self.assertEqual(
            empresa_ajena.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA"
        )

        mes_invalido = self.cliente.get(self.ruta, {**parametros_validos, "mes": "13"})
        self.assertEqual(mes_invalido.status_code, 400)
        self.assertEqual(mes_invalido.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

        anio_invalido = self.cliente.get(
            self.ruta, {**parametros_validos, "anio": "1999"}
        )
        self.assertEqual(anio_invalido.status_code, 400)

        parametro_extra = self.cliente.get(
            self.ruta, {**parametros_validos, "extra": "1"}
        )
        self.assertEqual(parametro_extra.status_code, 400)

        centro_inexistente = self.cliente.get(
            self.ruta, {**parametros_validos, "codigo_centro": "NOEXISTE"}
        )
        self.assertEqual(centro_inexistente.status_code, 404)
        self.assertEqual(
            centro_inexistente.json()["error"]["codigo"], "CENTRO_NO_ENCONTRADO"
        )
