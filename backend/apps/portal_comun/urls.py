"""Route requests to the common portal."""

from django.urls import path

from .views import AccesoView, CsrfView, SesionView

urlpatterns = [
    path("csrf/", CsrfView.as_view(), name="portal-csrf"),
    path("sesion/", SesionView.as_view(), name="portal-sesion"),
    path("acceso/", AccesoView.as_view(), name="portal-acceso"),
]
