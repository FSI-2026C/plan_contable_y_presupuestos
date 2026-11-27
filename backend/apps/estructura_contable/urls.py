"""Route requests to the accounting module."""

from django.urls import path

from .planes import PlanesView, PlanView
from .views import EstadoView

urlpatterns = [
    path("estado/", EstadoView.as_view(), name="estado"),
    path(
        "empresas/<str:codigo_empresa>/planes/",
        PlanesView.as_view(),
        name="empresa-planes",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/",
        PlanView.as_view(),
        name="empresa-plan",
    ),
]
