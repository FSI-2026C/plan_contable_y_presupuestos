"""List and resolve the active plans of an authorized company."""

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils.timezone import localdate
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from apps.portal_comun import sesiones
from apps.portal_comun.serializers import ErrorPortalSerializer
from apps.portal_comun.views import (
    COOKIE_SESION,
    ErrorPortal,
    PortalView,
    comprobar_empresa,
)

from .models import PlanContable

PARAMETROS_PLAN = [
    COOKIE_SESION,
    OpenApiParameter(name="X-Empresa-ID", location=OpenApiParameter.HEADER),
]
ERRORES_PLAN = {
    400: ErrorPortalSerializer,
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}


class PlanContableSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlanContable
        fields = (
            "id_plan",
            "codigo_empresa",
            "codigo_plan",
            "codigo_tipo_plan",
            "nombre_plan",
            "fecha_inicio",
            "fecha_fin",
            "estado_registro",
        )


class ContextoEmpresaView(PortalView):
    def get_queryset(self):
        usuario = sesiones.usuario_de_sesion(self.request)

        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesión para continuar.")

        codigo_empresa = self.kwargs["codigo_empresa"]
        comprobar_empresa(self.request, usuario, codigo_empresa)
        hoy = localdate()
        return PlanContable.objects.filter(
            Q(fecha_fin__isnull=True) | Q(fecha_fin__gte=hoy),
            codigo_empresa=codigo_empresa,
            estado_registro="A",
            fecha_inicio__lte=hoy,
        )


class PlanesView(ContextoEmpresaView):
    @extend_schema(
        tags=["estructura_contable"],
        operation_id="listar_planes_empresa",
        parameters=PARAMETROS_PLAN,
        responses={200: PlanContableSerializer(many=True), **ERRORES_PLAN},
    )
    def get(self, request, codigo_empresa):
        return Response(PlanContableSerializer(self.get_queryset(), many=True).data)


class PlanView(ContextoEmpresaView):
    @extend_schema(
        tags=["estructura_contable"],
        operation_id="consultar_plan_empresa",
        parameters=PARAMETROS_PLAN,
        responses={
            200: PlanContableSerializer,
            404: ErrorPortalSerializer,
            **ERRORES_PLAN,
        },
    )
    def get(self, request, codigo_empresa, id_plan):
        plan = get_object_or_404(self.get_queryset(), id_plan=id_plan)
        return Response(PlanContableSerializer(plan).data)
