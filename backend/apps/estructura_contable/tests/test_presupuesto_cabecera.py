"""Pruebas de cabecera presupuestal, permisos, aislamiento y moneda (HU07.3)."""

from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils.timezone import localdate

from apps.estructura_contable.models import (
    AsignacionMensual,
    CuentaContable,
    NodoPcge,
    PlanContable,
    Presupuesto,
    TechoPresupuesto,
)
from apps.estructura_contable.monedas import ErrorConsultaMoneda, MonedaReferencia
from apps.portal_comun.models import (
    AsignacionEmpresa,
    EmpresaComun,
    UsuarioAdministrado,
)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class PresupuestoCabeceraHU07Tests(TestCase):
    """Verifica creación BOR, permisos, aislamiento, claves únicas y fallo de moneda."""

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
        for codigo, rol in (
            ("responsable", "ADM"),
            ("analista", "USR"),
            ("externo", "USR"),
        ):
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
                razon_social=f"Razón Social {codigo}",
                ruc="20100000001" if codigo == "EMP-01" else "20100000002",
                empresa_prueba="S",
            )

        # Solo 'responsable' y 'analista' tienen acceso asignado a EMP-01
        for codigo_usuario in ("responsable", "analista"):
            AsignacionEmpresa.objects.create(
                codigo_usuario=codigo_usuario,
                codigo_empresa="EMP-01",
            )

        hoy = localdate()
        cls.plan_emp1 = PlanContable.objects.create(
            codigo_empresa="EMP-01",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan Contable EMP-01",
            fecha_inicio=hoy - timedelta(days=5),
        )
        cls.plan_emp2 = PlanContable.objects.create(
            codigo_empresa="EMP-02",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan Contable EMP-02",
            fecha_inicio=hoy - timedelta(days=5),
        )

    def iniciar_sesion(self, nombre_usuario):
        cliente = Client(enforce_csrf_checks=True)
        cliente.get(reverse("portal-csrf"))
        respuesta = self.enviar_json(
            cliente,
            "post",
            reverse("portal-sesion"),
            {"nombre_usuario": nombre_usuario, "contrasena": self.contrasena},
        )
        self.assertEqual(respuesta.status_code, 204)
        return cliente

    def enviar_json(self, cliente, metodo, ruta, payload, **extra):
        return getattr(cliente, metodo)(
            ruta,
            payload,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
            **extra,
        )

    def test_caso_1_creacion_exitosa_en_estado_bor_y_moneda_pen(self):
        """Caso 1: Responsable crea presupuesto 2026 en PEN activa y queda en BOR."""
        cliente = self.iniciar_sesion("responsable")
        ruta = reverse("plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan])

        respuesta = self.enviar_json(
            cliente,
            "post",
            ruta,
            {
                "codigo_presupuesto": "PRE-2026-ANUAL",
                "nombre_presupuesto": "Presupuesto Institucional 2026",
                "anio": 2026,
            },
        )

        self.assertEqual(respuesta.status_code, 201)
        datos = respuesta.json()
        self.assertEqual(datos["estado_presupuesto"], "BOR")
        self.assertEqual(datos["codigo_moneda"], "PEN")
        self.assertEqual(datos["anio"], 2026)
        self.assertEqual(datos["version"], 1)
        self.assertEqual(datos["codigo_empresa"], "EMP-01")
        self.assertEqual(datos["id_plan"], str(self.plan_emp1.id_plan))

    def test_caso_2_proteccion_de_permisos_y_acceso_no_autorizado(self):
        """Caso 2: Rechaza con 403 usuario sin empresa asignada o sin token CSRF."""
        ruta_emp1 = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )
        usuario_sin_acceso = self.iniciar_sesion("externo")

        prohibido = self.enviar_json(
            usuario_sin_acceso,
            "post",
            ruta_emp1,
            {"codigo_presupuesto": "PRE-NO-AUTH", "anio": 2026},
        )
        self.assertEqual(prohibido.status_code, 403)
        self.assertEqual(prohibido.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA")

        # Petición sin cabecera CSRF también es bloqueada con 403
        analista = self.iniciar_sesion("analista")
        sin_csrf = analista.post(
            ruta_emp1,
            {"codigo_presupuesto": "PRE-SIN-CSRF", "anio": 2026},
            content_type="application/json",
        )
        self.assertEqual(sin_csrf.status_code, 403)
        self.assertEqual(sin_csrf.json()["error"]["codigo"], "CSRF_INVALIDO")
        self.assertFalse(
            Presupuesto.objects.filter(
                codigo_presupuesto__in=["PRE-NO-AUTH", "PRE-SIN-CSRF"]
            ).exists()
        )

    def test_caso_3_pertenencia_al_plan_y_aislamiento_de_empresa(self):
        """Caso 3: Rechaza crear presupuesto usando UUID de un plan de otra empresa."""
        cliente = self.iniciar_sesion("responsable")

        # Intentar crear en EMP-01 pasando el UUID del plan perteneciente a EMP-02
        ruta_plan_ajeno = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp2.id_plan]
        )
        respuesta = self.enviar_json(
            cliente,
            "post",
            ruta_plan_ajeno,
            {"codigo_presupuesto": "PRE-CRUZADO", "anio": 2026},
        )

        self.assertIn(respuesta.status_code, (403, 404))
        self.assertFalse(
            Presupuesto.objects.filter(codigo_presupuesto="PRE-CRUZADO").exists()
        )

        # Cabecera X-Empresa-ID contradictoria con la ruta también debe rechazarse
        ruta_emp1 = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )
        contradictoria = self.enviar_json(
            cliente,
            "post",
            ruta_emp1,
            {"codigo_presupuesto": "PRE-HEADER-MAL", "anio": 2026},
            HTTP_X_EMPRESA_ID="EMP-02",
        )
        self.assertEqual(contradictoria.status_code, 400)
        self.assertEqual(
            contradictoria.json()["error"]["codigo"], "EMPRESA_CONTRADICTORIA"
        )

    def test_caso_4_claves_unicas_por_codigo_y_por_plan_anio_version(self):
        """Caso 4: Impide crear borradores duplicados con la misma clave de negocio."""
        cliente = self.iniciar_sesion("responsable")
        ruta = reverse("plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan])

        primero = self.enviar_json(
            cliente,
            "post",
            ruta,
            {"codigo_presupuesto": "PRE-2026-BASE", "anio": 2026, "version": 1},
        )
        self.assertEqual(primero.status_code, 201)

        # Duplicado por (plan, codigo_presupuesto)
        duplicado_codigo = self.enviar_json(
            cliente,
            "post",
            ruta,
            {"codigo_presupuesto": "PRE-2026-BASE", "anio": 2026, "version": 2},
        )
        self.assertEqual(duplicado_codigo.status_code, 409)
        self.assertEqual(
            duplicado_codigo.json()["error"]["codigo"], "REGISTRO_DUPLICADO"
        )

        # Duplicado por (plan, anio, version)
        duplicado_version = self.enviar_json(
            cliente,
            "post",
            ruta,
            {"codigo_presupuesto": "PRE-2026-OTRO", "anio": 2026, "version": 1},
        )
        self.assertEqual(duplicado_version.status_code, 409)
        self.assertEqual(
            duplicado_version.json()["error"]["codigo"], "REGISTRO_DUPLICADO"
        )
        self.assertEqual(Presupuesto.objects.filter(plan=self.plan_emp1).count(), 1)

    def test_caso_5_manejo_de_fallo_del_modulo_iii_consulta_moneda_pen(self):
        """Caso 5: Simula fallo en consulta PEN -> 503 sin persistir en BD."""
        cliente = self.iniciar_sesion("responsable")
        ruta = reverse("plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan])

        with (
            self.assertLogs("apps.estructura_contable.presupuestos", level="ERROR"),
            patch(
                "apps.estructura_contable.monedas.consultar_moneda",
                side_effect=ErrorConsultaMoneda("Timeout al consultar servicio III"),
            ),
        ):
            respuesta = self.enviar_json(
                cliente,
                "post",
                ruta,
                {"codigo_presupuesto": "PRE-FALLO-III", "anio": 2026},
            )

        self.assertEqual(respuesta.status_code, 503)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["error"]["codigo"], "MONEDA_NO_DISPONIBLE")
        self.assertIn("mensaje", cuerpo["error"])
        self.assertNotIn(
            "Timeout al consultar servicio III", respuesta.content.decode()
        )
        self.assertFalse(
            Presupuesto.objects.filter(codigo_presupuesto="PRE-FALLO-III").exists()
        )

        # También rechaza con 400 si el catálogo responde que PEN está inactiva
        with patch(
            "apps.estructura_contable.monedas.consultar_moneda",
            return_value=MonedaReferencia("PEN", "Sol", "S/", "I", simulada=True),
        ):
            inactiva = self.enviar_json(
                cliente,
                "post",
                ruta,
                {"codigo_presupuesto": "PRE-PEN-INACT", "anio": 2026},
            )
        self.assertEqual(inactiva.status_code, 400)
        self.assertEqual(inactiva.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

    def test_caso_6_registro_de_trazabilidad_y_marca_de_tiempo_en_bor(self):
        """Caso 6: Verifica marca de tiempo servidor, sesión y consulta posterior."""
        cliente = self.iniciar_sesion("responsable")
        ruta_lista = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )

        creado = self.enviar_json(
            cliente,
            "post",
            ruta_lista,
            {
                "codigo_presupuesto": "PRE-2026-AUDIT",
                "nombre_presupuesto": "Presupuesto auditado",
                "anio": 2026,
            },
        )
        self.assertEqual(creado.status_code, 201)
        datos = creado.json()

        # Verifica sello temporal generado por servidor y ámbito autorizado
        self.assertIsNotNone(datos["creado_en"])
        registro = Presupuesto.objects.get(id_presupuesto=datos["id_presupuesto"])
        self.assertIsNotNone(registro.creado_en)
        self.assertEqual(registro.estado_presupuesto, "BOR")

        # Verifica recuperación en el detalle con la sesión activa del actor
        ruta_detalle = reverse(
            "plan-presupuesto",
            args=["EMP-01", self.plan_emp1.id_plan, datos["id_presupuesto"]],
        )
        consulta = cliente.get(ruta_detalle)
        self.assertEqual(consulta.status_code, 200)
        self.assertEqual(consulta.json()["creado_en"], datos["creado_en"])

    def test_nuevo_borrador_tras_anulacion_conserva_version_previa_sin_copiar(self):
        cliente = self.iniciar_sesion("responsable")
        ruta_lista = reverse(
            "plan-presupuestos", args=["EMP-01", self.plan_emp1.id_plan]
        )
        anterior = Presupuesto.objects.create(
            plan=self.plan_emp1,
            codigo_presupuesto="PRE-2026-V1",
            nombre_presupuesto="Versión aprobada",
            anio=2026,
            version=1,
            codigo_moneda="PEN",
            estado_presupuesto="APR",
        )
        techo = TechoPresupuesto.objects.create(
            presupuesto=anterior,
            codigo_centro="ADM",
            importe_anual="100.00",
        )
        nodo = NodoPcge.objects.create(codigo_pcge="6211", descripcion="Sueldos")
        cuenta = CuentaContable.objects.create(
            plan=self.plan_emp1,
            codigo_cuenta="6211001",
            nombre_cuenta="Sueldos",
            nodo_pcge=nodo,
            naturaleza="D",
            presupuestable=True,
            requiere_centro=True,
            fecha_inicio=localdate(),
        )
        asignacion = AsignacionMensual.objects.create(
            techo=techo,
            cuenta=cuenta,
            mes=1,
            importe="25.50",
        )
        Presupuesto.objects.filter(pk=anterior.pk).update(estado_presupuesto="ANU")

        respuesta = self.enviar_json(
            cliente,
            "post",
            ruta_lista,
            {
                "codigo_presupuesto": "PRE-2026-V2",
                "nombre_presupuesto": "Corrección 2026",
                "anio": 2026,
                "version": 2,
            },
        )

        self.assertEqual(respuesta.status_code, 201)
        nuevo = Presupuesto.objects.get(
            id_presupuesto=respuesta.json()["id_presupuesto"]
        )
        anterior.refresh_from_db()
        self.assertEqual((nuevo.estado_presupuesto, nuevo.version), ("BOR", 2))
        self.assertEqual(anterior.estado_presupuesto, "ANU")
        self.assertEqual(anterior.nombre_presupuesto, "Versión aprobada")
        self.assertEqual(
            list(TechoPresupuesto.objects.filter(presupuesto=anterior)), [techo]
        )
        self.assertEqual(
            list(AsignacionMensual.objects.filter(techo=techo)), [asignacion]
        )
        self.assertFalse(TechoPresupuesto.objects.filter(presupuesto=nuevo).exists())
        self.assertFalse(
            AsignacionMensual.objects.filter(techo__presupuesto=nuevo).exists()
        )
