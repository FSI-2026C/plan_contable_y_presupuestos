"""Expose the shared identity maintenance to portal administrators."""

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import generics, mixins
from rest_framework.authentication import SessionAuthentication

from . import sesiones
from .administracion_serializers import (
    AsignacionAdministrativaSerializer,
    EdicionAsignacionSerializer,
    EdicionEmpresaSerializer,
    EdicionUsuarioSerializer,
    EmpresaAdministrativaSerializer,
    UsuarioAdministrativoSerializer,
)
from .models import AsignacionEmpresa, EmpresaComun, UsuarioAdministrado
from .serializers import ErrorPortalSerializer
from .views import CABECERA_CSRF, COOKIE_SESION, ErrorPortal, PortalView

ERRORES_ACCESO = {
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}
ERRORES_ESCRITURA = {
    400: ErrorPortalSerializer,
    409: ErrorPortalSerializer,
    **ERRORES_ACCESO,
}


def esquema_listado(serializer):
    return extend_schema_view(
        get=extend_schema(
            tags=["portal_comun"],
            parameters=[COOKIE_SESION],
            responses={200: serializer(many=True), **ERRORES_ACCESO},
        ),
        post=extend_schema(
            tags=["portal_comun"],
            parameters=[COOKIE_SESION, CABECERA_CSRF],
            responses={201: serializer, **ERRORES_ESCRITURA},
        ),
    )


def esquema_edicion(entrada, salida):
    return extend_schema(
        tags=["portal_comun"],
        parameters=[COOKIE_SESION, CABECERA_CSRF],
        request=entrada,
        responses={200: salida, 404: ErrorPortalSerializer, **ERRORES_ESCRITURA},
    )


class AdministracionView(PortalView, generics.GenericAPIView):
    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        usuario = sesiones.usuario_de_sesion(request)

        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")

        if usuario.rol_usuario != "ADM":
            raise ErrorPortal(403, "ROL_NO_AUTORIZADO", "Se requiere el rol ADM.")

        if request.method not in ("GET", "HEAD", "OPTIONS"):
            SessionAuthentication().enforce_csrf(request)

    def handle_exception(self, exc):
        if isinstance(exc, IntegrityError):
            estado_sql = getattr(exc.__cause__, "sqlstate", None)

            if estado_sql == "23505":
                exc = ErrorPortal(409, "REGISTRO_DUPLICADO", "Ya existe ese registro.")

            if estado_sql == "23503":
                exc = ErrorPortal(400, "REFERENCIA_INVALIDA", "Revise las referencias.")

        return super().handle_exception(exc)


class ListadoAdministrativoView(
    AdministracionView, mixins.ListModelMixin, mixins.CreateModelMixin
):
    def get(self, request, *args, **kwargs):
        return self.list(request, *args, **kwargs)

    def post(self, request, *args, **kwargs):
        with transaction.atomic():
            return self.create(request, *args, **kwargs)


class EdicionAdministrativaView(AdministracionView, mixins.UpdateModelMixin):
    claves = ()

    def get_object(self):
        claves = {campo: self.kwargs[campo] for campo in self.claves}
        return get_object_or_404(self.get_queryset().select_for_update(), **claves)

    def patch(self, request, *args, **kwargs):
        with transaction.atomic():
            return self.partial_update(request, *args, **kwargs)


@esquema_listado(EmpresaAdministrativaSerializer)
class EmpresasView(ListadoAdministrativoView):
    queryset = EmpresaComun.objects.all()
    serializer_class = EmpresaAdministrativaSerializer


@extend_schema_view(
    patch=esquema_edicion(EdicionEmpresaSerializer, EmpresaAdministrativaSerializer)
)
class EmpresaView(EdicionAdministrativaView):
    claves = ("codigo_empresa",)
    queryset = EmpresaComun.objects.all()
    serializer_class = EmpresaAdministrativaSerializer


@esquema_listado(UsuarioAdministrativoSerializer)
class UsuariosView(ListadoAdministrativoView):
    queryset = UsuarioAdministrado.objects.all()
    serializer_class = UsuarioAdministrativoSerializer


@extend_schema_view(
    patch=esquema_edicion(EdicionUsuarioSerializer, UsuarioAdministrativoSerializer)
)
class UsuarioView(EdicionAdministrativaView):
    claves = ("codigo_usuario",)
    queryset = UsuarioAdministrado.objects.all()
    serializer_class = UsuarioAdministrativoSerializer


@esquema_listado(AsignacionAdministrativaSerializer)
class AsignacionesView(ListadoAdministrativoView):
    queryset = AsignacionEmpresa.objects.all()
    serializer_class = AsignacionAdministrativaSerializer


@extend_schema_view(
    patch=esquema_edicion(
        EdicionAsignacionSerializer, AsignacionAdministrativaSerializer
    )
)
class AsignacionView(EdicionAdministrativaView):
    claves = ("codigo_usuario", "codigo_empresa")
    queryset = AsignacionEmpresa.objects.all()
    serializer_class = AsignacionAdministrativaSerializer
