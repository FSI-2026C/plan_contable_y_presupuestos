"""Expose the cost center master within an authorized company context."""

import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import DatabaseError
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
)

from . import repositorio_centros
from .centros_costo import CentroCostoReferencia, CentroDuplicadoError

logger = logging.getLogger(__name__)

PARAMETROS_CENTROS = [
    COOKIE_SESION,
    OpenApiParameter(name="X-Empresa-ID", location=OpenApiParameter.HEADER),
]
PARAMETROS_ESCRITURA_CENTROS = [*PARAMETROS_CENTROS, CABECERA_CSRF]
ERRORES_CENTROS = {
    400: ErrorPortalSerializer,
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}
ERRORES_ESCRITURA_CENTROS = {
    **ERRORES_CENTROS,
    409: ErrorPortalSerializer,
}


class CentroCostoEntradaSerializer(serializers.Serializer):
    def to_internal_value(self, data):
        if isinstance(data, dict):
            campos_invalidos = data.keys() - set(self.fields)

            if campos_invalidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(campos_invalidos), "Campo no permitido.")
                )

        return super().to_internal_value(data)


class CentroCostoSerializer(CentroCostoEntradaSerializer):
    codigo_centro = serializers.RegexField(r"\A[^/]+\Z", max_length=24)
    nombre_centro = serializers.CharField()
    codigo_centro_padre = serializers.CharField(
        max_length=24, allow_null=True, required=False
    )
    estado_registro = serializers.ChoiceField(
        choices=["A", "I"], required=False, default="A"
    )


class CentroCostoPatchSerializer(CentroCostoEntradaSerializer):
    nombre_centro = serializers.CharField(required=False)
    codigo_centro_padre = serializers.CharField(
        max_length=24, allow_null=True, required=False
    )
    estado_registro = serializers.ChoiceField(choices=["A", "I"], required=False)


class CentroCostoSalidaSerializer(serializers.Serializer):
    codigo_centro = serializers.CharField()
    nombre_centro = serializers.CharField()
    codigo_centro_padre = serializers.CharField(allow_null=True)
    estado_registro = serializers.ChoiceField(choices=["A", "I"])


def _salida(centro):
    return {
        "codigo_centro": centro.codigo_centro,
        "nombre_centro": centro.nombre_centro,
        "codigo_centro_padre": centro.codigo_centro_padre,
        "estado_registro": centro.estado_registro,
    }


class CentrosEmpresaView(PortalView):
    def _usuario_autorizado(self, request, codigo_empresa, *, requiere_admin=False):
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")

        comprobar_empresa(request, usuario, codigo_empresa)

        if requiere_admin and usuario.rol_usuario != "ADM":
            raise ErrorPortal(403, "ROL_NO_AUTORIZADO", "Se requiere el rol ADM.")

        return usuario

    def _guardar(self, request, codigo_empresa, codigo_centro=None):
        SessionAuthentication().enforce_csrf(request)
        self._usuario_autorizado(request, codigo_empresa, requiere_admin=True)
        serializador = (
            CentroCostoSerializer
            if codigo_centro is None
            else CentroCostoPatchSerializer
        )
        entrada = serializador(
            data=request.data,
            partial=codigo_centro is not None,
        )
        entrada.is_valid(raise_exception=True)

        if codigo_centro is None:
            datos = entrada.validated_data
            centro = CentroCostoReferencia(
                codigo_empresa=codigo_empresa,
                codigo_centro=datos["codigo_centro"],
                nombre_centro=datos["nombre_centro"],
                codigo_centro_padre=datos.get("codigo_centro_padre"),
                estado_registro=datos.get("estado_registro", "A"),
            )
            return repositorio_centros.guardar_centro(centro)

        actualizado = repositorio_centros.actualizar_centro_campos(
            codigo_empresa,
            codigo_centro,
            **entrada.validated_data,
        )

        if actualizado is None:
            raise ErrorPortal(
                404, "REGISTRO_NO_ENCONTRADO", "No se encontró el centro."
            )

        return actualizado

    def handle_exception(self, exc):
        if isinstance(exc, CentroDuplicadoError):
            detalle = exc.message_dict if hasattr(exc, "message_dict") else {}
            return Response(
                {
                    "error": {
                        "codigo": "REGISTRO_DUPLICADO",
                        "mensaje": "Ya existe un centro con este código en la empresa.",
                        "campos": detalle,
                    }
                },
                status=409,
            )

        if isinstance(exc, DjangoValidationError):
            detalle = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
            return Response(
                {
                    "error": {
                        "codigo": "SOLICITUD_INVALIDA",
                        "mensaje": "Revise la solicitud.",
                        "campos": detalle,
                    }
                },
                status=400,
            )

        if isinstance(exc, DatabaseError):
            logger.exception("Cost center storage is unavailable")
            return Response(
                {
                    "error": {
                        "codigo": "CENTROS_NO_DISPONIBLES",
                        "mensaje": "No se pudo consultar el maestro de centros.",
                        "campos": {},
                    }
                },
                status=503,
            )

        return super().handle_exception(exc)


class CentrosEmpresaListView(CentrosEmpresaView):
    @extend_schema(
        operation_id="listar_centros_costo_empresa",
        tags=["estructura_contable"],
        parameters=PARAMETROS_CENTROS,
        responses={200: CentroCostoSalidaSerializer(many=True), **ERRORES_CENTROS},
    )
    def get(self, request, codigo_empresa):
        self._usuario_autorizado(request, codigo_empresa)
        centros = repositorio_centros.listar_centros(codigo_empresa)
        return Response([_salida(centro) for centro in centros])

    @extend_schema(
        operation_id="crear_centro_costo_empresa",
        tags=["estructura_contable"],
        parameters=PARAMETROS_ESCRITURA_CENTROS,
        request=CentroCostoSerializer,
        responses={201: CentroCostoSalidaSerializer, **ERRORES_ESCRITURA_CENTROS},
    )
    def post(self, request, codigo_empresa):
        centro = self._guardar(request, codigo_empresa)
        return Response(_salida(centro), status=201)


class CentroEmpresaView(CentrosEmpresaView):
    @extend_schema(
        operation_id="consultar_centro_costo_empresa",
        tags=["estructura_contable"],
        parameters=PARAMETROS_CENTROS,
        responses={
            200: CentroCostoSalidaSerializer,
            404: ErrorPortalSerializer,
            **ERRORES_CENTROS,
        },
    )
    def get(self, request, codigo_empresa, codigo_centro):
        self._usuario_autorizado(request, codigo_empresa)
        centro = repositorio_centros.obtener_centro(codigo_empresa, codigo_centro)
        if centro is None:
            raise ErrorPortal(
                404, "REGISTRO_NO_ENCONTRADO", "No se encontró el centro."
            )
        return Response(_salida(centro))

    @extend_schema(
        operation_id="actualizar_centro_costo_empresa",
        tags=["estructura_contable"],
        parameters=PARAMETROS_ESCRITURA_CENTROS,
        request=CentroCostoPatchSerializer,
        responses={
            200: CentroCostoSalidaSerializer,
            404: ErrorPortalSerializer,
            **ERRORES_ESCRITURA_CENTROS,
        },
    )
    def patch(self, request, codigo_empresa, codigo_centro):
        centro = self._guardar(request, codigo_empresa, codigo_centro)
        return Response(_salida(centro))
