"""Create and query draft budget headers within an authorized company and plan."""

import logging

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils.timezone import localdate
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response

from apps.portal_comun import sesiones
from apps.portal_comun.serializers import ErrorPortalSerializer
from apps.portal_comun.views import (
    CABECERA_CSRF,
    COOKIE_SESION,
    ErrorPortal,
    PortalView,
    comprobar_empresa,
    error_portal,
)

from . import auditoria, monedas
from .models import (
    ESTADOS_PRESUPUESTO,
    PRESUPUESTO_PLAN_ANIO_VERSION_UNICO,
    PRESUPUESTO_PLAN_CODIGO_UNICO,
    PlanContable,
    Presupuesto,
)

logger = logging.getLogger(__name__)

PARAMETROS_PRESUPUESTO = [
    COOKIE_SESION,
    OpenApiParameter(name="X-Empresa-ID", location=OpenApiParameter.HEADER),
]
PARAMETROS_ESCRITURA_PRESUPUESTO = [*PARAMETROS_PRESUPUESTO, CABECERA_CSRF]
ERRORES_LECTURA_PRESUPUESTO = {
    400: ErrorPortalSerializer,
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    404: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}
ERRORES_ESCRITURA_PRESUPUESTO = {
    **ERRORES_LECTURA_PRESUPUESTO,
    409: ErrorPortalSerializer,
}


class CrearPresupuestoSerializer(serializers.Serializer):
    codigo_presupuesto = serializers.RegexField(r"\A[^/]+\Z", max_length=24)
    nombre_presupuesto = serializers.CharField(
        max_length=150, required=False, allow_blank=True, default=""
    )
    anio = serializers.IntegerField(min_value=2000, max_value=2100)
    version = serializers.IntegerField(
        min_value=1, max_value=32767, required=False, default=1
    )
    codigo_moneda = serializers.CharField(
        max_length=3, required=False, default=monedas.MONEDA_ESENCIAL
    )

    def to_internal_value(self, data):
        if isinstance(data, dict):
            campos_invalidos = data.keys() - set(self.fields)

            if campos_invalidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(campos_invalidos), "Campo no permitido.")
                )

        return super().to_internal_value(data)

    def validate_codigo_presupuesto(self, value):
        codigo = value.strip()

        if not codigo:
            raise serializers.ValidationError(
                "El código del presupuesto es obligatorio."
            )

        return codigo

    def validate_codigo_moneda(self, value):
        return value.strip().upper()


class FiltroPresupuestosSerializer(serializers.Serializer):
    anio = serializers.IntegerField(min_value=2000, max_value=2100, required=False)
    estado_presupuesto = serializers.ChoiceField(
        choices=ESTADOS_PRESUPUESTO, required=False
    )


class MotivoAnulacionSerializer(serializers.Serializer):
    motivo = serializers.CharField(max_length=2000, trim_whitespace=True)

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError("Envíe un objeto JSON.")
        campos_invalidos = data.keys() - set(self.fields)
        if campos_invalidos:
            raise serializers.ValidationError(
                dict.fromkeys(sorted(campos_invalidos), "Campo no permitido.")
            )
        return super().to_internal_value(data)


class PresupuestoSerializer(serializers.ModelSerializer):
    codigo_empresa = serializers.CharField(source="plan.codigo_empresa", read_only=True)
    id_plan = serializers.UUIDField(source="plan_id", read_only=True)
    codigo_plan = serializers.CharField(source="plan.codigo_plan", read_only=True)

    class Meta:
        model = Presupuesto
        fields = (
            "id_presupuesto",
            "codigo_empresa",
            "id_plan",
            "codigo_plan",
            "codigo_presupuesto",
            "nombre_presupuesto",
            "anio",
            "version",
            "codigo_moneda",
            "estado_presupuesto",
            "creado_en",
        )


def _plan_vigente(plan, hoy):
    return (
        plan.estado_registro == "A"
        and plan.fecha_inicio <= hoy
        and (plan.fecha_fin is None or plan.fecha_fin >= hoy)
    )


class PresupuestoBaseView(PortalView):
    def _resolver_plan(self, request, codigo_empresa, id_plan, *, exigir_vigente=False):
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")

        comprobar_empresa(request, usuario, codigo_empresa)
        plan = get_object_or_404(
            PlanContable, id_plan=id_plan, codigo_empresa=codigo_empresa
        )

        if exigir_vigente and not _plan_vigente(plan, localdate()):
            raise ErrorPortal(
                400,
                "PLAN_NO_VIGENTE",
                "El plan contable debe estar activo y vigente.",
            )

        return plan

    def handle_exception(self, exc):
        if isinstance(exc, monedas.ErrorConsultaMoneda):
            logger.exception("Currency catalog could not be queried")
            return error_portal(
                503,
                "MONEDA_NO_DISPONIBLE",
                "No se pudo verificar la moneda en el catálogo compartido.",
            )

        if isinstance(exc, IntegrityError):
            causa = exc.__cause__
            estado_sql = getattr(causa, "sqlstate", None)

            if estado_sql == "23505":
                diagnostico = getattr(causa, "diag", None)
                restriccion = getattr(diagnostico, "constraint_name", None)
                campos = {}

                if restriccion == PRESUPUESTO_PLAN_CODIGO_UNICO:
                    campos = {
                        "codigo_presupuesto": [
                            "Ya existe un presupuesto con ese código en el plan."
                        ]
                    }
                elif restriccion == PRESUPUESTO_PLAN_ANIO_VERSION_UNICO:
                    campos = {
                        "version": [
                            "Ya existe esa versión para el plan y año indicados."
                        ]
                    }

                return error_portal(
                    409,
                    "REGISTRO_DUPLICADO",
                    "Ya existe un presupuesto con esa clave en el plan.",
                    campos,
                )

        return super().handle_exception(exc)


class PresupuestosPlanView(PresupuestoBaseView):
    @extend_schema(
        operation_id="listar_presupuestos_plan",
        tags=["estructura_contable"],
        parameters=[*PARAMETROS_PRESUPUESTO, FiltroPresupuestosSerializer],
        responses={
            200: PresupuestoSerializer(many=True),
            **ERRORES_LECTURA_PRESUPUESTO,
        },
    )
    def get(self, request, codigo_empresa, id_plan):
        plan = self._resolver_plan(request, codigo_empresa, id_plan)
        filtro = FiltroPresupuestosSerializer(data=request.query_params)
        filtro.is_valid(raise_exception=True)
        consulta = Presupuesto.objects.select_related("plan").filter(plan=plan)

        if "anio" in filtro.validated_data:
            consulta = consulta.filter(anio=filtro.validated_data["anio"])

        if "estado_presupuesto" in filtro.validated_data:
            consulta = consulta.filter(
                estado_presupuesto=filtro.validated_data["estado_presupuesto"]
            )

        return Response(PresupuestoSerializer(consulta, many=True).data)

    @extend_schema(
        operation_id="crear_presupuesto_plan",
        tags=["estructura_contable"],
        parameters=PARAMETROS_ESCRITURA_PRESUPUESTO,
        request=CrearPresupuestoSerializer,
        responses={201: PresupuestoSerializer, **ERRORES_ESCRITURA_PRESUPUESTO},
    )
    def post(self, request, codigo_empresa, id_plan):
        SessionAuthentication().enforce_csrf(request)
        usuario = sesiones.usuario_de_sesion(request)
        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")
        plan = self._resolver_plan(
            request, codigo_empresa, id_plan, exigir_vigente=True
        )
        entrada = CrearPresupuestoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        datos = entrada.validated_data
        moneda = monedas.validar_moneda_presupuesto(datos["codigo_moneda"])

        with transaction.atomic():
            presupuesto = Presupuesto.objects.create(
                plan=plan,
                codigo_presupuesto=datos["codigo_presupuesto"],
                nombre_presupuesto=datos["nombre_presupuesto"],
                anio=datos["anio"],
                version=datos["version"],
                codigo_moneda=moneda.codigo_moneda,
                estado_presupuesto="BOR",
            )
            auditoria.registrar_evento(
                entidad="PRESUPUESTO",
                identificador=presupuesto.pk,
                accion="CREAR",
                codigo_usuario=usuario.codigo_usuario,
                cambios={
                    "id_plan": str(plan.pk),
                    "codigo_presupuesto": presupuesto.codigo_presupuesto,
                    "anio": presupuesto.anio,
                    "version": presupuesto.version,
                    "estado_presupuesto": presupuesto.estado_presupuesto,
                },
            )

        return Response(PresupuestoSerializer(presupuesto).data, status=201)


class PresupuestoPlanView(PresupuestoBaseView):
    @extend_schema(
        operation_id="consultar_presupuesto_plan",
        tags=["estructura_contable"],
        parameters=PARAMETROS_PRESUPUESTO,
        responses={200: PresupuestoSerializer, **ERRORES_LECTURA_PRESUPUESTO},
    )
    def get(self, request, codigo_empresa, id_plan, id_presupuesto):
        plan = self._resolver_plan(request, codigo_empresa, id_plan)
        presupuesto = get_object_or_404(
            Presupuesto.objects.select_related("plan"),
            id_presupuesto=id_presupuesto,
            plan=plan,
        )
        return Response(PresupuestoSerializer(presupuesto).data)


class TransicionPresupuestoView(PresupuestoBaseView):
    serializer_class = PresupuestoSerializer

    def _actor(self, request, codigo_empresa):
        usuario = sesiones.usuario_de_sesion(request)
        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")
        if usuario.rol_usuario not in {"ADM", "USR"}:
            raise ErrorPortal(
                403, "ROL_NO_AUTORIZADO", "El rol no puede modificar el presupuesto."
            )
        comprobar_empresa(request, usuario, codigo_empresa)
        return usuario.codigo_usuario

    def handle_exception(self, exc):
        from django.core.exceptions import ValidationError as ErrorValidacionDominio

        from .asignaciones import ErrorAsignacion

        if isinstance(exc, ErrorAsignacion):
            return error_portal(exc.estado, exc.codigo, exc.mensaje)
        if isinstance(exc, ErrorValidacionDominio):
            campos = (
                exc.message_dict
                if hasattr(exc, "message_dict")
                else {"detalle": exc.messages}
            )
            return error_portal(
                400, "SOLICITUD_INVALIDA", "Revise la solicitud.", campos
            )
        return super().handle_exception(exc)

    def _transicionar(
        self, request, codigo_empresa, id_plan, id_presupuesto, *, anular
    ):
        from . import transiciones_presupuesto

        actor = self._actor(request, codigo_empresa)
        SessionAuthentication().enforce_csrf(request)
        plan = self._resolver_plan(request, codigo_empresa, id_plan)
        if anular:
            entrada = MotivoAnulacionSerializer(data=request.data)
            entrada.is_valid(raise_exception=True)
            presupuesto = transiciones_presupuesto.anular_presupuesto(
                codigo_empresa=codigo_empresa,
                id_plan=plan.pk,
                id_presupuesto=id_presupuesto,
                codigo_usuario=actor,
                **entrada.validated_data,
            )
        else:
            if request.data not in ({}, None):
                raise serializers.ValidationError(
                    {"detalle": "La aprobación no admite campos en la solicitud."}
                )
            presupuesto = transiciones_presupuesto.aprobar_presupuesto(
                codigo_empresa=codigo_empresa,
                id_plan=plan.pk,
                id_presupuesto=id_presupuesto,
                codigo_usuario=actor,
            )
        presupuesto = Presupuesto.objects.select_related("plan").get(pk=presupuesto.pk)
        return Response(PresupuestoSerializer(presupuesto).data)


class AprobarPresupuestoView(TransicionPresupuestoView):
    @extend_schema(
        operation_id="aprobar_presupuesto",
        tags=["estructura_contable"],
        description=(
            "Aprueba un BOR después de revalidar techos y asignaciones bajo "
            "bloqueo transaccional."
        ),
        parameters=PARAMETROS_ESCRITURA_PRESUPUESTO,
        request=None,
        responses={200: PresupuestoSerializer, **ERRORES_ESCRITURA_PRESUPUESTO},
    )
    def post(self, request, codigo_empresa, id_plan, id_presupuesto):
        return self._transicionar(
            request, codigo_empresa, id_plan, id_presupuesto, anular=False
        )


class AnularPresupuestoView(TransicionPresupuestoView):
    @extend_schema(
        operation_id="anular_presupuesto",
        tags=["estructura_contable"],
        description=(
            "Anula un APR con motivo obligatorio y conserva actor, instante y "
            "motivo en auditoría."
        ),
        parameters=PARAMETROS_ESCRITURA_PRESUPUESTO,
        request=MotivoAnulacionSerializer,
        responses={200: PresupuestoSerializer, **ERRORES_ESCRITURA_PRESUPUESTO},
    )
    def post(self, request, codigo_empresa, id_plan, id_presupuesto):
        return self._transicionar(
            request, codigo_empresa, id_plan, id_presupuesto, anular=True
        )
