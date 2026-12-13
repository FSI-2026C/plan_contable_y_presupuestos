"""Route requests to the common portal."""

from django.urls import path

from .administracion import (
    AsignacionesView,
    AsignacionView,
    EmpresasView,
    EmpresaView,
    UsuariosView,
    UsuarioView,
)
from .views import AccesoView, CsrfView, SesionView

urlpatterns = [
    path("csrf/", CsrfView.as_view(), name="portal-csrf"),
    path("sesion/", SesionView.as_view(), name="portal-sesion"),
    path("acceso/", AccesoView.as_view(), name="portal-acceso"),
    path("empresas/", EmpresasView.as_view(), name="portal-empresas"),
    path(
        "empresas/<str:codigo_empresa>/", EmpresaView.as_view(), name="portal-empresa"
    ),
    path("usuarios/", UsuariosView.as_view(), name="portal-usuarios"),
    path(
        "usuarios/<str:codigo_usuario>/", UsuarioView.as_view(), name="portal-usuario"
    ),
    path("asignaciones/", AsignacionesView.as_view(), name="portal-asignaciones"),
    path(
        "asignaciones/<str:codigo_usuario>/<str:codigo_empresa>/",
        AsignacionView.as_view(),
        name="portal-asignacion",
    ),
]
