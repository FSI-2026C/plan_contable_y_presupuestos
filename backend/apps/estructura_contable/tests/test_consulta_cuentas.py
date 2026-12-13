"""Consulta de cuentas con sesiones reales, aislamiento y paginacion acotada."""

from datetime import date
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import DatabaseError, connection
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import reverse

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


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ConsultaCuentasApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")
        with connection.cursor() as cursor:
            cursor.execute(sql)

        cls.contrasena = "Consulta-Cuentas-45"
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
                hash_contrasena=make_password(cls.contrasena),
            )
        for codigo in ("EMP-01", "EMP-02"):
            EmpresaComun.objects.create(
                codigo_empresa=codigo,
                razon_social=codigo,
                ruc="20100000001" if codigo == "EMP-01" else "20100000002",
                empresa_prueba="S",
            )
            AsignacionEmpresa.objects.create(
                codigo_usuario="jefatura", codigo_empresa=codigo
            )
        AsignacionEmpresa.objects.create(
            codigo_usuario="analista", codigo_empresa="EMP-01"
        )

        cls.plan = cls.crear_plan("EMP-01", "GENERAL")
        cls.otro_plan = cls.crear_plan("EMP-02", "GENERAL")
        cls.historico = cls.crear_plan("EMP-01", "HISTORICO", estado="I")
        cls.nodo = NodoPcge.objects.create(
            codigo_pcge="6211", descripcion="Sueldos y salarios"
        )
        cls.padre = cls.crear_cuenta(cls.plan, "6211", "Agrupadora", imputable=False)
        cls.cuenta = cls.crear_cuenta(
            cls.plan, "6211001", "Sueldos de ventas", padre=cls.padre
        )
        cls.inactiva = cls.crear_cuenta(
            cls.plan,
            "6211002",
            "Sueldos de administracion",
            padre=cls.padre,
            estado_registro="I",
        )
        cls.crear_cuenta(cls.plan, "6211003", "Bonificaciones", padre=cls.padre)
        cls.crear_cuenta(cls.plan, "6211004", "Vacaciones", padre=cls.padre)
        cls.ajena = cls.crear_cuenta(cls.otro_plan, "6211001", "DATOS AJENOS")
        cls.antigua = cls.crear_cuenta(
            cls.historico, "6211001", "Cuenta historica", estado_registro="I"
        )

    @classmethod
    def crear_plan(cls, empresa, codigo, estado="A"):
        return PlanContable.objects.create(
            codigo_empresa=empresa,
            codigo_plan=codigo,
            nombre_plan=codigo,
            codigo_tipo_plan="01",
            fecha_inicio=date(2026, 1, 1),
            estado_registro=estado,
        )

    @classmethod
    def crear_cuenta(cls, plan, codigo, nombre, **cambios):
        return CuentaContable.objects.create(
            plan=plan,
            codigo_cuenta=codigo,
            nombre_cuenta=nombre,
            nodo_pcge=cls.nodo,
            naturaleza="D",
            fecha_inicio=date(2026, 1, 1),
            **cambios,
        )

    def setUp(self):
        self.cliente = self.iniciar_sesion("analista")
        self.lista = reverse("plan-cuentas", args=["EMP-01", self.plan.pk])
        self.detalle = reverse(
            "plan-cuenta", args=["EMP-01", self.plan.pk, self.cuenta.pk]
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

    def test_sin_sesion_responde_401_en_lista_y_detalle(self):
        for ruta in (self.lista, self.detalle):
            respuesta = Client().get(ruta)
            self.assertEqual(respuesta.status_code, 401)
            self.assertEqual(respuesta.json()["error"]["codigo"], "SESION_REQUERIDA")

    def test_adm_y_usr_consultan_solo_las_cuentas_del_plan(self):
        for usuario in ("jefatura", "analista"):
            respuesta = self.iniciar_sesion(usuario).get(self.lista)
            self.assertEqual(respuesta.status_code, 200)
            datos = respuesta.json()
            self.assertEqual(datos["total"], 5)
            self.assertEqual(datos["tamano_pagina"], 25)
            self.assertEqual(
                [c["codigo_cuenta"] for c in datos["resultados"]],
                ["6211", "6211001", "6211002", "6211003", "6211004"],
            )
            self.assertNotIn("DATOS AJENOS", respuesta.content.decode())

    def test_detalle_distingue_uuid_codigo_base_y_padre(self):
        respuesta = self.cliente.get(self.detalle)
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["id_cuenta"], str(self.cuenta.pk))
        self.assertEqual(datos["codigo_cuenta"], "6211001")
        self.assertEqual(datos["codigo_pcge"], "6211")
        self.assertEqual(datos["id_cuenta_padre"], str(self.padre.pk))
        self.assertEqual(datos["codigo_cuenta_padre"], "6211")
        self.assertEqual(datos["codigo_empresa"], "EMP-01")
        self.assertEqual(datos["id_plan"], str(self.plan.pk))

    def test_paginacion_estable_sin_duplicados_y_ultima_pagina_parcial(self):
        ids = []
        for numero, cantidad in ((1, 2), (2, 2), (3, 1)):
            respuesta = self.cliente.get(
                self.lista, {"pagina": numero, "tamano_pagina": 2}
            )
            self.assertEqual(respuesta.status_code, 200)
            datos = respuesta.json()
            self.assertEqual(datos["pagina"], numero)
            self.assertEqual(datos["total"], 5)
            self.assertEqual(datos["total_paginas"], 3)
            self.assertEqual(len(datos["resultados"]), cantidad)
            ids.extend(c["id_cuenta"] for c in datos["resultados"])
        self.assertEqual(len(set(ids)), 5)

    def test_busqueda_por_codigo_nombre_y_filtros_combinados(self):
        casos = (
            ({"buscar": "sUeLdOs"}, ["6211001", "6211002"]),
            ({"buscar": "6211003"}, ["6211003"]),
            ({"estado_registro": "I"}, ["6211002"]),
            ({"imputable": "false"}, ["6211"]),
            (
                {"buscar": "sueldos", "estado_registro": "A", "imputable": "true"},
                ["6211001"],
            ),
        )
        for filtros, codigos in casos:
            with self.subTest(filtros=filtros):
                respuesta = self.cliente.get(self.lista, filtros)
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(
                    [c["codigo_cuenta"] for c in respuesta.json()["resultados"]],
                    codigos,
                )

    def test_resultado_vacio_y_padre_nulo_tienen_formato_estable(self):
        respuesta = self.cliente.get(self.lista, {"buscar": "NO EXISTE"})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.json(),
            {
                "total": 0,
                "pagina": 1,
                "tamano_pagina": 25,
                "total_paginas": 1,
                "resultados": [],
            },
        )
        ruta = reverse("plan-cuenta", args=["EMP-01", self.plan.pk, self.padre.pk])
        datos = self.cliente.get(ruta).json()
        self.assertIsNone(datos["id_cuenta_padre"])
        self.assertIsNone(datos["codigo_cuenta_padre"])

    def test_paginacion_y_filtros_invalidos_tienen_error_comun(self):
        casos = (
            {"pagina": 0},
            {"pagina": "X"},
            {"pagina": 99},
            {"tamano_pagina": 0},
            {"tamano_pagina": 101},
            {"estado_registro": "X"},
            {"imputable": "X"},
            {"buscar": "X" * 151},
            {"empresa": "EMP-02"},
        )
        for filtros in casos:
            with self.subTest(filtros=filtros):
                respuesta = self.cliente.get(self.lista, filtros)
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "SOLICITUD_INVALIDA"
                )
                self.assertTrue(respuesta.json()["error"]["campos"])

    def test_empresa_ajena_revocacion_y_cabecera_contradictoria(self):
        ruta = reverse("plan-cuentas", args=["EMP-02", self.otro_plan.pk])
        self.assertEqual(self.cliente.get(ruta).status_code, 403)
        self.assertEqual(
            self.cliente.get(self.lista, HTTP_X_EMPRESA_ID="EMP-02").status_code, 400
        )
        AsignacionEmpresa.objects.filter(
            codigo_usuario="analista", codigo_empresa="EMP-01"
        ).update(estado_registro="I")
        self.assertEqual(self.cliente.get(self.lista).status_code, 403)
        self.assertEqual(self.cliente.get(self.detalle).status_code, 403)

    def test_plan_y_cuenta_cruzados_o_inexistentes_no_se_exponen(self):
        cliente = self.iniciar_sesion("jefatura")
        rutas = (
            reverse("plan-cuentas", args=["EMP-01", self.otro_plan.pk]),
            reverse("plan-cuenta", args=["EMP-01", self.plan.pk, self.ajena.pk]),
            reverse("plan-cuenta", args=["EMP-01", self.plan.pk, self.antigua.pk]),
            reverse("plan-cuenta", args=["EMP-01", self.plan.pk, uuid4()]),
        )
        for ruta in rutas:
            respuesta = cliente.get(ruta)
            self.assertEqual(respuesta.status_code, 404)
            self.assertEqual(
                respuesta.json()["error"]["codigo"], "REGISTRO_NO_ENCONTRADO"
            )

    def test_cuentas_y_planes_inactivos_conservan_consulta_historica(self):
        lista = reverse("plan-cuentas", args=["EMP-01", self.historico.pk])
        detalle = reverse(
            "plan-cuenta", args=["EMP-01", self.historico.pk, self.antigua.pk]
        )
        self.assertEqual(self.cliente.get(lista).json()["total"], 1)
        respuesta = self.cliente.get(detalle)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["estado_registro"], "I")

    def test_consultas_de_listado_no_crecen_por_fila_y_tienen_limite(self):
        def medir():
            with CaptureQueriesContext(connection) as contexto:
                respuesta = self.cliente.get(self.lista, {"tamano_pagina": 3})
            consultas = [
                c["sql"]
                for c in contexto.captured_queries
                if '"F1M_CUENTA_CONT"' in c["sql"]
            ]
            return respuesta, consultas

        _, consultas_antes = medir()
        for numero in range(5, 15):
            self.crear_cuenta(
                self.plan, f"6211{numero:03d}", f"Cuenta {numero}", padre=self.padre
            )
        respuesta, consultas_despues = medir()
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()["resultados"]), 3)
        self.assertEqual(len(consultas_antes), 2)
        self.assertEqual(len(consultas_despues), 2)
        self.assertTrue(any("LIMIT 3" in sql.upper() for sql in consultas_despues))

    def test_fallo_db_devuelve_503_sin_detalles_internos(self):
        with (
            self.assertLogs("apps.portal_comun.views", level="ERROR"),
            patch(
                "apps.estructura_contable.consulta_cuentas.CuentaContable.objects.filter",
                side_effect=DatabaseError("detalle interno no publicable"),
            ),
        ):
            respuesta = self.cliente.get(self.lista)
        self.assertEqual(respuesta.status_code, 503)
        self.assertNotIn("detalle interno", respuesta.content.decode())

    def test_alta_cuenta_adm_crea_activa_y_rechaza_campos_reservados_y_duplicado(self):
        adm = self.iniciar_sesion("jefatura")
        adm.get(reverse("portal-csrf"))
        token = adm.cookies["csrftoken"].value

        respuesta = adm.post(
            self.lista,
            data={
                "codigo_cuenta": "6211099",
                "nombre_cuenta": "Bonificaciones",
                "codigo_pcge": "6211",
                "naturaleza": "D",
                "fecha_inicio": "2026-01-01",
                "id_padre": str(self.padre.pk),
                "imputable": True,
                "requiere_centro": True,
                "presupuestable": True,
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["estado_registro"], "A")
        self.assertEqual(respuesta.json()["codigo_cuenta"], "6211099")
        evento = EventoAuditoria.objects.get(
            entidad="CUENTA",
            identificador_registro=respuesta.json()["id_cuenta"],
        )
        self.assertEqual(evento.accion, "CREAR")
        self.assertEqual(evento.codigo_usuario, "jefatura")

        duplicado = adm.post(
            self.lista,
            data={
                "codigo_cuenta": "6211099",
                "nombre_cuenta": "Repetida",
                "codigo_pcge": "6211",
                "naturaleza": "D",
                "fecha_inicio": "2026-01-01",
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(duplicado.status_code, 409)
        self.assertEqual(duplicado.json()["error"]["codigo"], "REGISTRO_DUPLICADO")

        campo_reservado = adm.post(
            self.lista,
            data={
                "codigo_cuenta": "6211098",
                "nombre_cuenta": "Con estado forzado",
                "codigo_pcge": "6211",
                "naturaleza": "D",
                "fecha_inicio": "2026-01-01",
                "estado_registro": "I",
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(campo_reservado.status_code, 400)

    def test_alta_cuenta_usr_autorizado_y_pcge_lista_nodos(self):
        self.cliente.get(reverse("portal-csrf"))
        token = self.cliente.cookies["csrftoken"].value
        respuesta = self.cliente.post(
            self.lista,
            data={
                "codigo_cuenta": "6211097",
                "nombre_cuenta": "Alta del analista",
                "codigo_pcge": "6211",
                "naturaleza": "D",
                "fecha_inicio": "2026-01-01",
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["estado_registro"], "A")
        self.assertEqual(self.cliente.get(self.lista).status_code, 200)

        pcge = self.cliente.get(reverse("catalogo-pcge"))
        self.assertEqual(pcge.status_code, 200)
        self.assertTrue(any(n["codigo_pcge"] == "6211" for n in pcge.json()))

    def test_alta_conserva_sesion_csrf_y_aislamiento(self):
        datos = {
            "codigo_cuenta": "6211096",
            "nombre_cuenta": "Alta protegida",
            "codigo_pcge": "6211",
            "naturaleza": "D",
            "fecha_inicio": "2026-01-01",
        }
        self.cliente.get(reverse("portal-csrf"))
        token = self.cliente.cookies["csrftoken"].value
        anonimo = Client(enforce_csrf_checks=True)
        anonimo.get(reverse("portal-csrf"))
        token_anonimo = anonimo.cookies["csrftoken"].value
        for nombre, cliente, ruta, cabeceras, estado in (
            (
                "sin sesion",
                anonimo,
                self.lista,
                {"HTTP_X_CSRFTOKEN": token_anonimo},
                401,
            ),
            ("sin csrf", self.cliente, self.lista, {}, 403),
            (
                "empresa ajena",
                self.cliente,
                reverse("plan-cuentas", args=["EMP-02", self.otro_plan.pk]),
                {"HTTP_X_CSRFTOKEN": token},
                403,
            ),
            (
                "plan ajeno",
                self.cliente,
                reverse("plan-cuentas", args=["EMP-01", self.otro_plan.pk]),
                {"HTTP_X_CSRFTOKEN": token},
                404,
            ),
            (
                "cabecera cruzada",
                self.cliente,
                self.lista,
                {"HTTP_X_CSRFTOKEN": token, "HTTP_X_EMPRESA_ID": "EMP-02"},
                400,
            ),
        ):
            with self.subTest(nombre=nombre):
                respuesta = cliente.post(
                    ruta, data=datos, content_type="application/json", **cabeceras
                )
                self.assertEqual(respuesta.status_code, estado)
        self.assertFalse(
            CuentaContable.objects.filter(codigo_cuenta="6211096").exists()
        )

    def editar_cuenta(self, cambios, ruta=None):
        return self.cliente.patch(
            ruta or self.detalle,
            cambios,
            content_type="application/json",
            headers={"X-CSRFToken": self.cliente.cookies["csrftoken"].value},
        )

    def test_edicion_conserva_el_codigo_y_audita_solo_los_cambios(self):
        self.assertEqual(self.cliente.patch(self.detalle).status_code, 403)
        self.assertEqual(
            self.editar_cuenta({"codigo_cuenta": "6211010"}).status_code, 400
        )
        self.assertEqual(self.editar_cuenta({"estado_registro": "I"}).status_code, 400)

        for intento in range(2):
            with self.subTest(intento=intento):
                respuesta = self.editar_cuenta({"nombre_cuenta": "Nómina"})
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(respuesta.json()["codigo_cuenta"], "6211001")

        evento = EventoAuditoria.objects.get(identificador_registro=self.cuenta.pk)
        self.assertEqual(evento.codigo_usuario, "analista")
        self.assertEqual(evento.accion, "ACTUALIZAR")
        self.assertEqual(
            evento.cambios,
            {"nombre_cuenta": {"anterior": "Sueldos de ventas", "nuevo": "Nómina"}},
        )

    def test_edicion_rechaza_ciclos_padres_ajenos_y_fechas_invalidas(self):
        padre_ajeno = self.crear_cuenta(
            self.otro_plan, "6211", "Padre externo", imputable=False
        )
        ruta_padre = reverse(
            "plan-cuenta", args=["EMP-01", self.plan.pk, self.padre.pk]
        )

        for ruta, cambios, campo in (
            (self.detalle, {"id_cuenta_padre": str(padre_ajeno.pk)}, "id_cuenta_padre"),
            (ruta_padre, {"id_cuenta_padre": str(self.cuenta.pk)}, "id_cuenta_padre"),
            (ruta_padre, {"fecha_fin": "2026-03-01"}, "fecha_fin"),
            (self.detalle, {"fecha_fin": "2025-12-31"}, "fecha_fin"),
        ):
            with self.subTest(cambios=cambios):
                respuesta = self.editar_cuenta(cambios, ruta)
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn(campo, respuesta.json()["error"]["campos"])

        self.assertFalse(EventoAuditoria.objects.exists())

    def test_edicion_y_delete_conservan_historial_y_aislamiento(self):
        detalle_inactivo = reverse(
            "plan-cuenta", args=["EMP-01", self.plan.pk, self.inactiva.pk]
        )
        detalle_ajeno = reverse(
            "plan-cuenta", args=["EMP-02", self.otro_plan.pk, self.ajena.pk]
        )
        self.assertEqual(
            self.editar_cuenta({"nombre_cuenta": "Cambio"}, detalle_ajeno).status_code,
            403,
        )
        self.assertEqual(
            self.editar_cuenta(
                {"nombre_cuenta": "Cambio"}, detalle_inactivo
            ).status_code,
            400,
        )
        self.assertEqual(self.cliente.delete(detalle_inactivo).status_code, 405)
        respuesta = self.cliente.get(detalle_inactivo)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["estado_registro"], "I")

    def test_baja_logica_audita_inactiva_habilitaciones_y_conserva_consulta(self):
        habilitacion = HabilitacionCuentaCentro.objects.create(
            plan=self.plan,
            cuenta=self.cuenta,
            codigo_centro="ADM",
        )
        ruta_baja = reverse(
            "plan-cuenta-baja", args=["EMP-01", self.plan.pk, self.cuenta.pk]
        )
        respuesta = self.cliente.post(
            ruta_baja,
            data={},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.cliente.cookies["csrftoken"].value,
        )

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["estado_registro"], "I")
        self.cuenta.refresh_from_db()
        habilitacion.refresh_from_db()
        self.assertEqual(self.cuenta.codigo_cuenta, "6211001")
        self.assertEqual(habilitacion.estado_registro, "I")
        evento = EventoAuditoria.objects.get(
            entidad="CUENTA",
            identificador_registro=self.cuenta.pk,
            accion="BAJA_LOGICA",
        )
        self.assertEqual(evento.codigo_usuario, "analista")
        self.assertEqual(evento.cambios["habilitaciones_centro_inactivadas"], ["ADM"])

        detalle = self.cliente.get(self.detalle)
        self.assertEqual(detalle.status_code, 200)
        self.assertEqual(detalle.json()["estado_registro"], "I")
        self.assertEqual(self.cliente.delete(self.detalle).status_code, 405)

    def test_baja_rechaza_cuentas_padre_y_asignaciones_en_borrador(self):
        ruta_padre = reverse(
            "plan-cuenta-baja", args=["EMP-01", self.plan.pk, self.padre.pk]
        )
        ruta_cuenta = reverse(
            "plan-cuenta-baja", args=["EMP-01", self.plan.pk, self.cuenta.pk]
        )
        cabeceras = {"HTTP_X_CSRFTOKEN": self.cliente.cookies["csrftoken"].value}

        padre_con_hijas = self.cliente.post(
            ruta_padre, data={}, content_type="application/json", **cabeceras
        )
        self.assertEqual(padre_con_hijas.status_code, 400)

        presupuesto = Presupuesto.objects.create(
            plan=self.plan,
            codigo_presupuesto="PRE-PENDIENTE-BAJA",
            anio=2026,
        )
        techo = TechoPresupuesto.objects.create(
            presupuesto=presupuesto,
            codigo_centro="ADM",
            importe_anual=Decimal("100.00"),
        )
        AsignacionMensual.objects.create(
            techo=techo,
            cuenta=self.cuenta,
            mes=1,
            importe=Decimal("10.00"),
        )
        con_asignacion = self.cliente.post(
            ruta_cuenta, data={}, content_type="application/json", **cabeceras
        )
        self.assertEqual(con_asignacion.status_code, 400)
        self.cuenta.refresh_from_db()
        self.assertEqual(self.cuenta.estado_registro, "A")
        self.assertFalse(
            EventoAuditoria.objects.filter(
                entidad="CUENTA", accion="BAJA_LOGICA"
            ).exists()
        )
