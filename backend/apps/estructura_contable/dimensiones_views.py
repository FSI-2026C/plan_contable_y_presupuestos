"""Expose account-center habilitations and operational dimensions."""

import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import DatabaseError, transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response

from apps.portal_comun import sesiones
from apps.portal_comun.serializers import ErrorPortalSerializer
from apps.portal_comun.views import (
    CABECERA_CSRF,
    ErrorPortal,
    PortalView,
    comprobar_empresa,
)

from . import dimensiones
from .consulta_cuentas import PARAMETROS_CUENTA
from .models import CuentaContable, PlanContable

logger = logging.getLogger(__name__)

PARAMETROS_DIMENSIONES = [*PARAMETROS_CUENTA]
PARAMETROS_HABILITACION = [*PARAMETROS_DIMENSIONES, CABECERA_CSRF]
ERRORES_DIMENSIONES = {
    400: ErrorPortalSerializer,
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    404: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}


class FechaOperacionSerializer(serializers.Serializer):
    fecha_operacion = serializers.DateField()

    def to_internal_value(self, data):
        desconocidos = set(data) - set(self.fields)

        if desconocidos:
            raise serializers.ValidationError(
                dict.fromkeys(sorted(desconocidos), "Parametro no permitido.")
            )

        return super().to_internal_value(dict(data.items()))


class HabilitarCentroSerializer(serializers.Serializer):
    codigo_centro = serializers.CharField(max_length=24, allow_blank=False)
    fecha_operacion = serializers.DateField()

    def to_internal_value(self, data):
        if isinstance(data, dict):
            desconocidos = set(data) - set(self.fields)

            if desconocidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(desconocidos), "Campo no permitido.")
                )

        return super().to_internal_value(data)


class DimensionesCuentaSerializer(serializers.Serializer):
    cuenta_id = serializers.UUIDField(source="id_cuenta")
    codigo_cuenta = serializers.CharField()
    nombre = serializers.CharField(source="nombre_cuenta")
    estado = serializers.RegexField(r"\A[AI]\Z", source="estado_registro")
    imputable = serializers.BooleanField()
    requiere_centro = serializers.BooleanField()
    fecha_inicio = serializers.DateField()
    fecha_fin = serializers.DateField(allow_null=True)
    fecha_operacion = serializers.DateField()
    centros_habilitados = serializers.ListField(
        child=serializers.CharField(), allow_empty=True
    )


class HabilitacionesCuentaCentroView(PortalView):
    def _cuenta_autorizada(self, request, codigo_empresa, id_plan, id_cuenta):
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")

        comprobar_empresa(request, usuario, codigo_empresa)
        plan = get_object_or_404(
            PlanContable, pk=id_plan, codigo_empresa=codigo_empresa
        )
        return get_object_or_404(CuentaContable, pk=id_cuenta, plan=plan)

    def handle_exception(self, exc):
        if isinstance(exc, DjangoValidationError):
            detalle = exc.message_dict if hasattr(exc, "message_dict") else {}
            return Response(
                {
                    "error": {
                        "codigo": "SOLICITUD_INVALIDA",
                        "mensaje": "Revise la solicitud.",
                        "campos": detalle or {"detalle": exc.messages},
                    }
                },
                status=400,
            )

        if isinstance(exc, DatabaseError):
            logger.exception("Account dimensions could not be queried")
            return Response(
                {
                    "error": {
                        "codigo": "DIMENSIONES_NO_DISPONIBLES",
                        "mensaje": "No se pudieron consultar las dimensiones.",
                        "campos": {},
                    }
                },
                status=503,
            )

        return super().handle_exception(exc)

    @staticmethod
    def _salida(cuenta, fecha_operacion, centros_habilitados):
        return {
            "id_cuenta": cuenta.id_cuenta,
            "codigo_cuenta": cuenta.codigo_cuenta,
            "nombre_cuenta": cuenta.nombre_cuenta,
            "estado_registro": cuenta.estado_registro,
            "imputable": cuenta.imputable,
            "requiere_centro": cuenta.requiere_centro,
            "fecha_inicio": cuenta.fecha_inicio,
            "fecha_fin": cuenta.fecha_fin,
            "fecha_operacion": fecha_operacion,
            "centros_habilitados": centros_habilitados,
        }

    @extend_schema(
        operation_id="consultar_dimensiones_cuenta",
        tags=["estructura_contable"],
        description=(
            "Devuelve las dimensiones habilitadas y activas para la cuenta en la "
            "fecha de operación indicada. Contrato local de 01C; su adopción por "
            "otros módulos es independiente."
        ),
        parameters=[
            *PARAMETROS_DIMENSIONES,
            FechaOperacionSerializer,
        ],
        responses={
            200: DimensionesCuentaSerializer,
            **ERRORES_DIMENSIONES,
        },
    )
    def get(self, request, codigo_empresa, id_plan, id_cuenta):
        cuenta = self._cuenta_autorizada(request, codigo_empresa, id_plan, id_cuenta)
        entrada = FechaOperacionSerializer(data=request.query_params)
        entrada.is_valid(raise_exception=True)
        fecha_operacion = entrada.validated_data["fecha_operacion"]
        cuenta, centros_habilitados = dimensiones.obtener_dimensiones_cuenta(
            cuenta, fecha_operacion
        )
        salida = DimensionesCuentaSerializer(
            self._salida(cuenta, fecha_operacion, centros_habilitados)
        )

        return Response(salida.data)

    @extend_schema(
        operation_id="habilitar_centro_cuenta",
        tags=["estructura_contable"],
        parameters=PARAMETROS_HABILITACION,
        request=HabilitarCentroSerializer,
        responses={
            201: DimensionesCuentaSerializer,
            **ERRORES_DIMENSIONES,
        },
    )
    @transaction.atomic
    def post(self, request, codigo_empresa, id_plan, id_cuenta):
        SessionAuthentication().enforce_csrf(request)
        cuenta = self._cuenta_autorizada(request, codigo_empresa, id_plan, id_cuenta)
        entrada = HabilitarCentroSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        datos = entrada.validated_data
        dimensiones.habilitar_centro(
            cuenta,
            datos["codigo_centro"],
            datos["fecha_operacion"],
        )
        cuenta, centros_habilitados = dimensiones.obtener_dimensiones_cuenta(
            cuenta, datos["fecha_operacion"]
        )
        salida = DimensionesCuentaSerializer(
            self._salida(cuenta, datos["fecha_operacion"], centros_habilitados)
        )

        return Response(salida.data, status=201)
