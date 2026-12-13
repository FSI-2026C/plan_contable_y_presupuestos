"""Route requests to the accounting module."""

from django.urls import path

from .asignaciones_views import (
    AsignacionesTechoView,
    AsignacionMesView,
    TechoPresupuestoView,
    TechosPresupuestoView,
)
from .centros_views import CentroEmpresaView, CentrosEmpresaListView
from .consulta_cuentas import (
    BajaCuentaView,
    CuentaPlanView,
    CuentasPlanView,
    PcgeListView,
)
from .dimensiones_views import HabilitacionesCuentaCentroView
from .ejecucion_views import EjecucionMensualView
from .planes import PlanesView, PlanView
from .presupuestos import (
    AnularPresupuestoView,
    AprobarPresupuestoView,
    PresupuestoPlanView,
    PresupuestosPlanView,
)
from .views import EstadoView

urlpatterns = [
    path("estado/", EstadoView.as_view(), name="estado"),
    path("pcge/", PcgeListView.as_view(), name="catalogo-pcge"),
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
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/cuentas/",
        CuentasPlanView.as_view(),
        name="plan-cuentas",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/cuentas/<uuid:id_cuenta>/",
        CuentaPlanView.as_view(),
        name="plan-cuenta",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/cuentas/<uuid:id_cuenta>/baja/",
        BajaCuentaView.as_view(),
        name="plan-cuenta-baja",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/cuentas/<uuid:id_cuenta>/dimensiones/",
        HabilitacionesCuentaCentroView.as_view(),
        name="cuenta-dimensiones",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/ejecucion-mensual/",
        EjecucionMensualView.as_view(),
        name="plan-ejecucion-mensual",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/",
        PresupuestosPlanView.as_view(),
        name="plan-presupuestos",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/",
        PresupuestoPlanView.as_view(),
        name="plan-presupuesto",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/aprobar/",
        AprobarPresupuestoView.as_view(),
        name="presupuesto-aprobar",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/anular/",
        AnularPresupuestoView.as_view(),
        name="presupuesto-anular",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/techos/",
        TechosPresupuestoView.as_view(),
        name="presupuesto-techos",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/techos/<uuid:id_techo>/",
        TechoPresupuestoView.as_view(),
        name="presupuesto-techo",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/techos/<uuid:id_techo>/asignaciones/",
        AsignacionesTechoView.as_view(),
        name="techo-asignaciones",
    ),
    path(
        "empresas/<str:codigo_empresa>/planes/<uuid:id_plan>/presupuestos/<uuid:id_presupuesto>/techos/<uuid:id_techo>/asignaciones/<uuid:id_cuenta>/<int:mes>/",
        AsignacionMesView.as_view(),
        name="techo-asignacion-mes",
    ),
    path(
        "empresas/<str:codigo_empresa>/centros-costo/",
        CentrosEmpresaListView.as_view(),
        name="centros-empresa",
    ),
    path(
        "empresas/<str:codigo_empresa>/centros-costo/<str:codigo_centro>/",
        CentroEmpresaView.as_view(),
        name="centro-empresa",
    ),
]
