"""Expose sessions and company access for the common portal."""

import logging

from django.db import DatabaseError
from django.http import Http404
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import ParseError, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import repositorio, sesiones
from .serializers import (
    AccesoSerializer,
    CredencialesSerializer,
    EmpresaSolicitadaSerializer,
    ErrorPortalSerializer,
    SesionSerializer,
    UsuarioSerializer,
)

logger = logging.getLogger(__name__)

CABECERA_CSRF = OpenApiParameter(
    name="X-CSRFToken", location=OpenApiParameter.HEADER, required=True
)
COOKIE_SESION = OpenApiParameter(
    name="sessionid", location=OpenApiParameter.COOKIE, required=True
)


def error_portal(estado, codigo, mensaje, campos=None):
    return Response(
        {"error": {"codigo": codigo, "mensaje": mensaje, "campos": campos or {}}},
        status=estado,
    )


def sesion_requerida():
    return error_portal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")


class ErrorPortal(Exception):
    def __init__(self, estado, codigo, mensaje):
        super().__init__(mensaje)
        self.estado = estado
        self.codigo = codigo
        self.mensaje = mensaje


def comprobar_empresa(request, usuario, codigo_empresa):
    cabecera_empresa = request.headers.get("X-Empresa-ID")

    if cabecera_empresa is not None and cabecera_empresa != codigo_empresa:
        raise ErrorPortal(
            400, "EMPRESA_CONTRADICTORIA", "Los códigos de empresa deben coincidir."
        )

    if not repositorio.listar_empresas(
        usuario.codigo_usuario, codigo_empresa=codigo_empresa
    ):
        raise ErrorPortal(
            403, "EMPRESA_NO_AUTORIZADA", "No tiene acceso a la empresa solicitada."
        )


class CsrfView(APIView):
    """Set the CSRF cookie before the first portal write."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="preparar_csrf_portal",
        tags=["portal_comun"],
        description="Prepara la cookie CSRF del navegador para el portal común.",
        parameters=[
            OpenApiParameter(
                name="Set-Cookie",
                location=OpenApiParameter.HEADER,
                response=[204],
                description="Cookie csrftoken para las operaciones del portal.",
            )
        ],
        responses={204: None},
        auth=[],
    )
    @method_decorator(never_cache)
    def get(self, request):
        get_token(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(never_cache, name="dispatch")
class PortalView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def handle_exception(self, exc):
        if isinstance(exc, ErrorPortal):
            return error_portal(exc.estado, exc.codigo, exc.mensaje)

        if isinstance(exc, Http404):
            return error_portal(
                404, "REGISTRO_NO_ENCONTRADO", "No se encontró el registro."
            )

        if isinstance(exc, DatabaseError):
            logger.exception("Shared identity could not be queried")
            return error_portal(
                503, "ACCESO_NO_DISPONIBLE", "No se pudo consultar el acceso."
            )

        if isinstance(exc, (ParseError, ValidationError)):
            campos = exc.detail if isinstance(exc.detail, dict) else {}
            return error_portal(
                400, "SOLICITUD_INVALIDA", "Revise la solicitud.", campos
            )

        if isinstance(exc, PermissionDenied):
            return error_portal(
                403, "CSRF_INVALIDO", "Verifique la cookie de seguridad."
            )

        return super().handle_exception(exc)


class SesionView(PortalView):
    @extend_schema(
        operation_id="iniciar_sesion_portal",
        tags=["portal_comun"],
        auth=[],
        parameters=[CABECERA_CSRF],
        request=CredencialesSerializer,
        responses={
            204: None,
            400: ErrorPortalSerializer,
            401: ErrorPortalSerializer,
            403: ErrorPortalSerializer,
            503: ErrorPortalSerializer,
        },
    )
    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        entrada = CredencialesSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        usuario = sesiones.autenticar(**entrada.validated_data)

        if usuario is None:
            return error_portal(
                401,
                "CREDENCIALES_INVALIDAS",
                "El usuario o la contraseña son inválidos.",
            )

        sesiones.iniciar_sesion(request, usuario)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        operation_id="consultar_sesion_portal",
        tags=["portal_comun"],
        auth=[],
        parameters=[COOKIE_SESION],
        responses={
            200: SesionSerializer,
            401: ErrorPortalSerializer,
            503: ErrorPortalSerializer,
        },
    )
    def get(self, request):
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            return sesion_requerida()

        empresas = repositorio.listar_empresas(usuario.codigo_usuario)
        salida = SesionSerializer({"usuario": usuario, "empresas": empresas})
        return Response(salida.data)

    @extend_schema(
        operation_id="cerrar_sesion_portal",
        tags=["portal_comun"],
        auth=[],
        parameters=[CABECERA_CSRF],
        responses={204: None, 403: ErrorPortalSerializer, 503: ErrorPortalSerializer},
    )
    def delete(self, request):
        SessionAuthentication().enforce_csrf(request)
        sesiones.cerrar_sesion(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AccesoView(PortalView):
    @extend_schema(
        operation_id="validar_acceso_portal",
        tags=["portal_comun"],
        auth=[],
        parameters=[
            COOKIE_SESION,
            EmpresaSolicitadaSerializer,
            OpenApiParameter(name="X-Empresa-ID", location=OpenApiParameter.HEADER),
        ],
        responses={
            200: AccesoSerializer,
            400: ErrorPortalSerializer,
            401: ErrorPortalSerializer,
            403: ErrorPortalSerializer,
            503: ErrorPortalSerializer,
        },
    )
    def get(self, request):
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            return sesion_requerida()

        entrada = EmpresaSolicitadaSerializer(data=request.query_params)
        entrada.is_valid(raise_exception=True)
        codigo = entrada.validated_data["codigo_empresa"]
        comprobar_empresa(request, usuario, codigo)

        return Response(
            {"usuario": UsuarioSerializer(usuario).data, "codigo_empresa": codigo}
        )
