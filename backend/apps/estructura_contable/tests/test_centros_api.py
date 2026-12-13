"""Exercise the cost center API with the consolidated PostgreSQL table shape."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import suppress
from io import StringIO
from threading import Barrier, BrokenBarrierError
from types import SimpleNamespace
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils.timezone import localdate

from apps.estructura_contable import repositorio_centros
from apps.estructura_contable.centros_costo import CentroCostoReferencia
from apps.estructura_contable.models import PlanContable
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


class CentrosCostoApiTests(TestCase):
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
        self.usuario = SimpleNamespace(codigo_usuario="USR-01", rol_usuario="ADM")
        self.cliente = Client()
        parches = [
            patch(
                "apps.estructura_contable.centros_views.sesiones.usuario_de_sesion",
                return_value=self.usuario,
            ),
            patch("apps.estructura_contable.centros_views.comprobar_empresa"),
            patch(
                "apps.estructura_contable.centros_views.SessionAuthentication.enforce_csrf"
            ),
        ]
        for parche in parches:
            parche.start()
            self.addCleanup(parche.stop)

    def test_crea_consulta_edita_e_inactiva_un_centro(self):
        lista = reverse("centros-empresa", args=["EMP-01"])
        detalle = reverse("centro-empresa", args=["EMP-01", "ADM"])

        creado = self.cliente.post(
            lista,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )

        self.assertEqual(creado.status_code, 201)
        self.assertEqual(creado.json()["estado_registro"], "A")
        self.assertEqual(self.cliente.get(detalle).status_code, 200)

        editado = self.cliente.patch(
            detalle,
            {"nombre_centro": "Administración general"},
            content_type="application/json",
        )
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.json()["nombre_centro"], "Administración general")

        inactivado = self.cliente.patch(
            detalle,
            {"estado_registro": "I"},
            content_type="application/json",
        )
        self.assertEqual(inactivado.status_code, 200)
        self.assertEqual(inactivado.json()["estado_registro"], "I")
        self.assertEqual(self.cliente.get(detalle).status_code, 200)

    def test_no_permite_codigos_repetidos_ni_padres_de_otra_empresa(self):
        lista = reverse("centros-empresa", args=["EMP-01"])
        payload = {"codigo_centro": "ADM", "nombre_centro": "Administración"}
        self.assertEqual(
            self.cliente.post(
                lista, payload, content_type="application/json"
            ).status_code,
            201,
        )
        duplicado = self.cliente.post(lista, payload, content_type="application/json")
        self.assertEqual(duplicado.status_code, 409)
        self.assertEqual(duplicado.json()["error"]["codigo"], "REGISTRO_DUPLICADO")

        con_padre_ajeno = self.cliente.post(
            lista,
            {
                "codigo_centro": "HIJO",
                "nombre_centro": "Hijo",
                "codigo_centro_padre": "NO-EXISTE",
            },
            content_type="application/json",
        )
        self.assertEqual(con_padre_ajeno.status_code, 400)

    def test_post_y_patch_rechazan_campos_no_permitidos_y_clave_inmutable(self):
        lista = reverse("centros-empresa", args=["EMP-01"])
        detalle = reverse("centro-empresa", args=["EMP-01", "ADM"])

        con_extra = self.cliente.post(
            lista,
            {
                "codigo_centro": "ADM",
                "nombre_centro": "Administración",
                "campo_extra": "valor",
            },
            content_type="application/json",
        )
        self.assertEqual(con_extra.status_code, 400)
        self.assertEqual(con_extra.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

        self.assertEqual(
            self.cliente.post(
                lista,
                {"codigo_centro": "ADM", "nombre_centro": "Administración"},
                content_type="application/json",
            ).status_code,
            201,
        )

        cambio_codigo = self.cliente.patch(
            detalle,
            {"codigo_centro": "OTRO"},
            content_type="application/json",
        )
        self.assertEqual(cambio_codigo.status_code, 400)
        self.assertEqual(cambio_codigo.json()["error"]["codigo"], "SOLICITUD_INVALIDA")

        patch_extra = self.cliente.patch(
            detalle,
            {"campo_extra": "valor"},
            content_type="application/json",
        )
        self.assertEqual(patch_extra.status_code, 400)

    def test_integridad_no_duplicado_no_se_traduce_como_codigo_repetido(self):
        causa = Exception("fk violation")
        causa.sqlstate = "23503"
        error = IntegrityError("fk violation")
        error.__cause__ = causa

        with (
            patch.object(repositorio_centros, "listar_centros", return_value=[]),
            patch.object(
                repositorio_centros.connection,
                "cursor",
                side_effect=error,
            ),
            self.assertRaises(ValidationError) as ctx,
        ):
            repositorio_centros.guardar_centro(
                CentroCostoReferencia("EMP-01", "ADM", nombre_centro="Administración")
            )

        self.assertNotIn("Ya existe", str(ctx.exception))

    def test_usuario_sin_rol_adm_no_puede_modificar(self):
        self.usuario.rol_usuario = "USR"
        respuesta = self.cliente.post(
            reverse("centros-empresa", args=["EMP-01"]),
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )
        self.assertEqual(respuesta.status_code, 403)

    def test_empresa_solicitada_no_ve_centros_de_otra_empresa(self):
        self.cliente.post(
            reverse("centros-empresa", args=["EMP-01"]),
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )
        respuesta = self.cliente.get(reverse("centro-empresa", args=["EMP-02", "ADM"]))
        self.assertEqual(respuesta.status_code, 404)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class CentrosCostoIntegracionPortalTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        archivo = (
            settings.BASE_DIR.parent
            / "documentacion/integracion/empresa/empresa_usuarios.sql"
        )
        sql = archivo.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")

        with connection.cursor() as cursor:
            cursor.execute(sql)
            cursor.execute(DDL_CENTROS)

        cls.contrasena = "Brisa!Sol-Orbita-45"
        for codigo, rol in (("jefatura", "ADM"), ("analista", "USR")):
            UsuarioAdministrado.objects.create(
                codigo_usuario=codigo,
                nombre_usuario=codigo,
                nombre_completo=codigo,
                rol_usuario=rol,
                hash_contrasena=make_password(cls.contrasena),
            )

        EmpresaComun.objects.create(
            codigo_empresa="EMP-01",
            razon_social="Empresa Prueba",
            ruc="12345678901",
            empresa_prueba="S",
        )
        EmpresaComun.objects.create(
            codigo_empresa="EMP-02",
            razon_social="Empresa Productiva",
            ruc="12345678902",
            empresa_prueba="N",
        )
        EmpresaComun.objects.create(
            codigo_empresa="EMP-INACTIVA",
            razon_social="Empresa Inactiva",
            ruc="12345678903",
            empresa_prueba="S",
            estado_registro="I",
        )

        for codigo_usuario in ("jefatura", "analista"):
            AsignacionEmpresa.objects.create(
                codigo_usuario=codigo_usuario, codigo_empresa="EMP-01"
            )

    def iniciar_sesion(self, nombre):
        cliente = Client(enforce_csrf_checks=True)
        cliente.get(reverse("portal-csrf"))
        respuesta = self.enviar(
            cliente,
            "post",
            reverse("portal-sesion"),
            {"nombre_usuario": nombre, "contrasena": self.contrasena},
        )
        self.assertEqual(respuesta.status_code, 204)
        return cliente

    def enviar(self, cliente, metodo, ruta, datos, **extra):
        return getattr(cliente, metodo)(
            ruta,
            datos,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value,
            **extra,
        )

    def test_listado_centros_usa_una_consulta_con_uno_o_varios_registros(self):
        usuario = self.iniciar_sesion("analista")
        ruta_lista = reverse("centros-empresa", args=["EMP-01"])
        with connection.cursor() as cursor:
            cursor.execute(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoPadCod", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s, %s)",
                ["EMP-01", "CENTRO-01", "Centro 1", None, "A"],
            )

        with CaptureQueriesContext(connection) as consultas_uno:
            respuesta_uno = usuario.get(ruta_lista)

        with connection.cursor() as cursor:
            cursor.executemany(
                'INSERT INTO "F1M_CENTRO_COSTO" '
                '("EmpCod", "CcoCod", "CcoNom", "CcoPadCod", "CcoEstReg") '
                "VALUES (%s, %s, %s, %s, %s)",
                [
                    ["EMP-01", f"CENTRO-0{indice}", f"Centro {indice}", None, "A"]
                    for indice in range(2, 6)
                ],
            )

        with CaptureQueriesContext(connection) as consultas_varios:
            respuesta_varios = usuario.get(ruta_lista)

        consultas_centros_uno = [
            consulta
            for consulta in consultas_uno.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and '"F1M_CENTRO_COSTO"' in consulta["sql"]
        ]
        consultas_centros_varios = [
            consulta
            for consulta in consultas_varios.captured_queries
            if consulta["sql"].lstrip().upper().startswith("SELECT")
            and '"F1M_CENTRO_COSTO"' in consulta["sql"]
        ]

        self.assertEqual(respuesta_uno.status_code, 200)
        self.assertEqual(respuesta_varios.status_code, 200)
        self.assertEqual(len(respuesta_uno.json()), 1)
        self.assertEqual(len(respuesta_varios.json()), 5)
        self.assertEqual(len(consultas_centros_uno), 1)
        self.assertEqual(len(consultas_centros_varios), 1)

    def test_sin_sesion_todas_las_rutas_protegidas_responden_401(self):
        rutas = [
            reverse("portal-sesion"),
            reverse("portal-acceso"),
            reverse("portal-empresas"),
            reverse("portal-empresa", args=["EMP-01"]),
            reverse("portal-usuarios"),
            reverse("portal-usuario", args=["analista"]),
            reverse("portal-asignaciones"),
            reverse("portal-asignacion", args=["analista", "EMP-01"]),
            reverse("empresa-planes", args=["EMP-01"]),
            reverse(
                "empresa-plan",
                args=["EMP-01", "00000000-0000-0000-0000-000000000001"],
            ),
            reverse("centros-empresa", args=["EMP-01"]),
            reverse("centro-empresa", args=["EMP-01", "ADM"]),
        ]

        for ruta in rutas:
            with self.subTest(ruta=ruta):
                respuesta = self.client.get(ruta)

                self.assertEqual(respuesta.status_code, 401)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "SESION_REQUERIDA"
                )

    def test_cerrar_sesion_invalida_cookie_en_apis_contables_y_administrativas(self):
        usuario = self.iniciar_sesion("analista")
        cookie_sesion = usuario.cookies[settings.SESSION_COOKIE_NAME].value

        cerrada = self.enviar(usuario, "delete", reverse("portal-sesion"), {})
        self.assertEqual(cerrada.status_code, 204)

        cliente_con_cookie_anterior = Client()
        cliente_con_cookie_anterior.cookies[settings.SESSION_COOKIE_NAME] = (
            cookie_sesion
        )
        rutas = [
            reverse("empresa-planes", args=["EMP-01"]),
            reverse("portal-empresas"),
        ]

        for ruta in rutas:
            with self.subTest(ruta=ruta):
                respuesta = cliente_con_cookie_anterior.get(ruta)

                self.assertEqual(respuesta.status_code, 401)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "SESION_REQUERIDA"
                )

    def test_empresa_de_ruta_y_cabecera_coinciden_para_ambos_roles(self):
        clientes = {
            "ADM": self.iniciar_sesion("jefatura"),
            "USR": self.iniciar_sesion("analista"),
        }
        rutas = [
            reverse("empresa-planes", args=["EMP-01"]),
            reverse(
                "empresa-plan",
                args=["EMP-01", "00000000-0000-0000-0000-000000000001"],
            ),
            reverse("centros-empresa", args=["EMP-01"]),
            reverse("centro-empresa", args=["EMP-01", "ADM"]),
        ]

        for rol, cliente in clientes.items():
            for ruta in rutas:
                with self.subTest(rol=rol, ruta=ruta):
                    respuesta = cliente.get(ruta, HTTP_X_EMPRESA_ID="EMP-02")

                    self.assertEqual(respuesta.status_code, 400)
                    self.assertEqual(
                        respuesta.json()["error"]["codigo"],
                        "EMPRESA_CONTRADICTORIA",
                    )

    def test_exige_sesion_csrf_rol_y_aislamiento_real_del_portal(self):
        lista_emp1 = reverse("centros-empresa", args=["EMP-01"])
        lista_emp2 = reverse("centros-empresa", args=["EMP-02"])

        sin_sesion = self.client.get(lista_emp1)
        self.assertEqual(sin_sesion.status_code, 401)
        self.assertEqual(sin_sesion.json()["error"]["codigo"], "SESION_REQUERIDA")

        usuario = self.iniciar_sesion("analista")
        admin = self.iniciar_sesion("jefatura")

        self.assertEqual(usuario.get(lista_emp1).status_code, 200)
        ajena = usuario.get(lista_emp2)
        self.assertEqual(ajena.status_code, 403)
        self.assertEqual(ajena.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA")

        contradictoria = usuario.get(lista_emp1, HTTP_X_EMPRESA_ID="EMP-02")
        self.assertEqual(contradictoria.status_code, 400)
        self.assertEqual(
            contradictoria.json()["error"]["codigo"], "EMPRESA_CONTRADICTORIA"
        )

        prohibido = self.enviar(
            usuario,
            "post",
            lista_emp1,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
        )
        self.assertEqual(prohibido.status_code, 403)
        self.assertEqual(prohibido.json()["error"]["codigo"], "ROL_NO_AUTORIZADO")

        sin_csrf = admin.post(
            lista_emp1,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
            content_type="application/json",
        )
        self.assertEqual(sin_csrf.status_code, 403)
        self.assertEqual(sin_csrf.json()["error"]["codigo"], "CSRF_INVALIDO")

        creado = self.enviar(
            admin,
            "post",
            lista_emp1,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
        )
        self.assertEqual(creado.status_code, 201)
        self.assertEqual(admin.get(lista_emp1).status_code, 200)

        detalle_emp1 = reverse("centro-empresa", args=["EMP-01", "ADM"])
        consultado = admin.get(detalle_emp1)
        self.assertEqual(consultado.status_code, 200)

        editado = self.enviar(
            admin,
            "patch",
            detalle_emp1,
            {"nombre_centro": "Administración general"},
        )
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.json()["nombre_centro"], "Administración general")

        duplicado = self.enviar(
            admin,
            "post",
            lista_emp1,
            {"codigo_centro": "ADM", "nombre_centro": "Administración"},
        )
        self.assertEqual(duplicado.status_code, 409)
        self.assertEqual(duplicado.json()["error"]["codigo"], "REGISTRO_DUPLICADO")

        self.assertEqual(admin.get(lista_emp2).status_code, 403)

    def test_cambio_y_revocacion_de_empresa_actualiza_acceso_contable(self):
        hoy = localdate()
        plan = PlanContable.objects.create(
            codigo_empresa="EMP-02",
            codigo_plan="GENERAL",
            codigo_tipo_plan="01",
            nombre_plan="Plan de prueba",
            fecha_inicio=hoy,
        )
        usuario = self.iniciar_sesion("analista")
        admin = self.iniciar_sesion("jefatura")
        listado_planes = reverse("empresa-planes", args=["EMP-02"])
        listado_centros = reverse("centros-empresa", args=["EMP-02"])
        acceso = reverse("portal-acceso")
        asignaciones = reverse("portal-asignaciones")
        datos_asignacion = {
            "codigo_usuario": "analista",
            "codigo_empresa": "EMP-02",
        }

        for ruta in (listado_planes, listado_centros):
            with self.subTest(ruta=ruta, estado="sin_asignacion"):
                self.assertEqual(usuario.get(ruta).status_code, 403)

        asignada = self.enviar(admin, "post", asignaciones, datos_asignacion)
        self.assertEqual(asignada.status_code, 201)
        self.assertEqual(
            usuario.get(acceso, {"codigo_empresa": "EMP-02"}).status_code, 200
        )

        respuesta_planes = usuario.get(listado_planes)
        self.assertEqual(respuesta_planes.status_code, 200)
        self.assertEqual(
            [elemento["id_plan"] for elemento in respuesta_planes.json()],
            [str(plan.pk)],
        )
        self.assertEqual(usuario.get(listado_centros).status_code, 200)

        detalle_asignacion = reverse("portal-asignacion", args=["analista", "EMP-02"])
        revocada = self.enviar(
            admin,
            "patch",
            detalle_asignacion,
            {"estado_registro": "I"},
        )
        self.assertEqual(revocada.status_code, 200)

        for ruta in (listado_planes, listado_centros):
            with self.subTest(ruta=ruta, estado="asignacion_revocada"):
                respuesta = usuario.get(ruta)
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(
                    respuesta.json()["error"]["codigo"], "EMPRESA_NO_AUTORIZADA"
                )

    def test_preparar_centros_demo_exige_empresa_de_prueba_activa_y_no_duplica(self):
        primera_salida = StringIO()
        segunda_salida = StringIO()

        call_command(
            "preparar_centros_demo",
            codigo_empresa="EMP-01",
            stdout=primera_salida,
        )
        call_command(
            "preparar_centros_demo",
            codigo_empresa="EMP-01",
            stdout=segunda_salida,
        )

        self.assertIn("ADM: creado.", primera_salida.getvalue())
        self.assertIn("ADM: ya existe; se conserva.", segunda_salida.getvalue())
        self.assertEqual(len(repositorio_centros.listar_centros("EMP-01")), 3)

        for invalida in ("EMP-INEXISTENTE", "EMP-02", "EMP-INACTIVA"):
            with self.subTest(empresa=invalida), self.assertRaises(CommandError):
                call_command("preparar_centros_demo", codigo_empresa=invalida)


class CentrosCostoConcurrenciaTests(TransactionTestCase):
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

    def test_dos_creaciones_simultaneas_conservan_un_solo_codigo(self):
        barrera = Barrier(2)
        listar_original = repositorio_centros.listar_centros

        def listar_sincronizado(codigo_empresa):
            centros = listar_original(codigo_empresa)
            barrera.wait(timeout=10)
            return centros

        def crear():
            connections.close_all()
            centro = CentroCostoReferencia(
                codigo_empresa="EMP-CONCURRENTE",
                codigo_centro="ADM",
                nombre_centro="Administración",
            )
            try:
                repositorio_centros.guardar_centro(centro)
                return "creado"
            except ValidationError:
                return "duplicado"
            finally:
                connections.close_all()

        with (
            patch.object(
                repositorio_centros,
                "listar_centros",
                side_effect=listar_sincronizado,
            ),
            ThreadPoolExecutor(max_workers=2) as ejecutor,
        ):
            resultados = list(ejecutor.map(lambda _: crear(), range(2)))

        self.assertCountEqual(resultados, ["creado", "duplicado"])
        self.assertEqual(len(repositorio_centros.listar_centros("EMP-CONCURRENTE")), 1)

    def test_dos_actualizaciones_simultaneas_no_crean_ciclo(self):
        repositorio_centros.guardar_centro(
            CentroCostoReferencia("EMP-CICLO", "A", nombre_centro="Centro A")
        )
        repositorio_centros.guardar_centro(
            CentroCostoReferencia("EMP-CICLO", "B", nombre_centro="Centro B")
        )

        inicio = Barrier(2)
        barrera_validacion = Barrier(2)
        validar_original = repositorio_centros.validar_jerarquia

        def validar_sincronizado(*args, **kwargs):
            validar_original(*args, **kwargs)
            with suppress(BrokenBarrierError):
                barrera_validacion.wait(timeout=0.3)

        def actualizar(codigo, padre):
            connections.close_all()
            inicio.wait(timeout=5)
            try:
                repositorio_centros.actualizar_centro_campos(
                    "EMP-CICLO",
                    codigo,
                    codigo_centro_padre=padre,
                )
                return "actualizado"
            except ValidationError:
                return "ciclo"
            finally:
                connections.close_all()

        with (
            patch.object(
                repositorio_centros,
                "validar_jerarquia",
                side_effect=validar_sincronizado,
            ),
            ThreadPoolExecutor(max_workers=2) as ejecutor,
        ):
            futuros = [
                ejecutor.submit(actualizar, "A", "B"),
                ejecutor.submit(actualizar, "B", "A"),
            ]
            resultados = [f.result() for f in futuros]

        self.assertCountEqual(resultados, ["actualizado", "ciclo"])
        centros = {
            c.codigo_centro: c.codigo_centro_padre
            for c in repositorio_centros.listar_centros("EMP-CICLO")
        }
        self.assertFalse(centros["A"] == "B" and centros["B"] == "A")
