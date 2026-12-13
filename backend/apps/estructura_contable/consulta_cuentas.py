"""Consulta paginada de cuentas dentro de la empresa y el plan autorizados."""

from django.core.exceptions import ValidationError as ErrorValidacionDominio
from django.core.paginator import EmptyPage, Paginator
from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404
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

from .cuentas import modificar_cuenta
from .models import CuentaContable, PlanContable
from .serializers import EntradaEstrictaSerializer

PARAMETROS_CUENTA = [
    COOKIE_SESION,
    OpenApiParameter(name="X-Empresa-ID", location=OpenApiParameter.HEADER),
]
ERRORES_CONSULTA = {
    400: ErrorPortalSerializer,
    401: ErrorPortalSerializer,
    403: ErrorPortalSerializer,
    404: ErrorPortalSerializer,
    503: ErrorPortalSerializer,
}


class FiltroCuentasSerializer(serializers.Serializer):
    buscar = serializers.CharField(max_length=150, required=False, allow_blank=True)
    estado_registro = serializers.ChoiceField(choices=["A", "I"], required=False)
    imputable = serializers.BooleanField(required=False)
    pagina = serializers.IntegerField(min_value=1, default=1)
    tamano_pagina = serializers.IntegerField(min_value=1, max_value=100, default=25)

    def to_internal_value(self, data):
        desconocidos = set(data) - set(self.fields)
        if desconocidos:
            raise serializers.ValidationError(
                dict.fromkeys(sorted(desconocidos), "Parametro no permitido.")
            )
        # QueryDict aplica reglas HTML que convierten un booleano ausente en false.
        return super().to_internal_value(dict(data.items()))


class CuentaConsultaSerializer(serializers.ModelSerializer):
    id_plan = serializers.UUIDField(source="plan_id", read_only=True)
    codigo_empresa = serializers.CharField(source="plan.codigo_empresa", read_only=True)
    codigo_plan = serializers.CharField(source="plan.codigo_plan", read_only=True)
    codigo_pcge = serializers.CharField(source="nodo_pcge_id", read_only=True)
    descripcion_pcge = serializers.CharField(
        source="nodo_pcge.descripcion", read_only=True
    )
    id_cuenta_padre = serializers.UUIDField(
        source="padre_id", read_only=True, allow_null=True
    )
    codigo_cuenta_padre = serializers.CharField(
        source="padre.codigo_cuenta", read_only=True, allow_null=True
    )

    class Meta:
        model = CuentaContable
        fields = (
            "id_cuenta",
            "id_plan",
            "codigo_empresa",
            "codigo_plan",
            "codigo_cuenta",
            "nombre_cuenta",
            "codigo_pcge",
            "descripcion_pcge",
            "id_cuenta_padre",
            "codigo_cuenta_padre",
            "naturaleza",
            "imputable",
            "requiere_centro",
            "presupuestable",
            "fecha_inicio",
            "fecha_fin",
            "estado_registro",
        )
        read_only_fields = fields


class EditarCuentaSerializer(EntradaEstrictaSerializer):
    nombre_cuenta = serializers.CharField(max_length=150, required=False)
    id_cuenta_padre = serializers.UUIDField(required=False, allow_null=True)
    fecha_inicio = serializers.DateField(required=False)
    fecha_fin = serializers.DateField(required=False, allow_null=True)


class PaginaCuentasSerializer(serializers.Serializer):
    total = serializers.IntegerField(min_value=0)
    pagina = serializers.IntegerField(min_value=1)
    tamano_pagina = serializers.IntegerField(min_value=1, max_value=100)
    total_paginas = serializers.IntegerField(min_value=1)
    resultados = CuentaConsultaSerializer(many=True)


class ConsultaCuentasBaseView(PortalView):
    def _usuario_autorizado(self, request, codigo_empresa):
        usuario = sesiones.usuario_de_sesion(request)
        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesion para continuar.")

        comprobar_empresa(request, usuario, codigo_empresa)
        return usuario

    def _cuentas_autorizadas(self, request, codigo_empresa, id_plan):
        self._usuario_autorizado(request, codigo_empresa)
        plan = get_object_or_404(
            PlanContable, pk=id_plan, codigo_empresa=codigo_empresa
        )
        return (
            CuentaContable.objects.filter(plan=plan)
            .select_related("plan", "nodo_pcge", "padre")
            .order_by("codigo_cuenta")
        )


class CuentasPlanView(ConsultaCuentasBaseView):
    @extend_schema(
        operation_id="listar_cuentas_plan",
        tags=["estructura_contable"],
        description=(
            "Lista cuentas activas e inactivas del plan autorizado, incluidas las "
            "historicas. Buscar coincide parcialmente con codigo o nombre, sin "
            "distinguir mayusculas. Orden por codigo textual; pagina inicial 1, "
            "tamano 25, maximo 100. Un listado vacio tiene total 0 y una pagina "
            "vacia. Una pagina inexistente responde 400."
        ),
        parameters=[*PARAMETROS_CUENTA, FiltroCuentasSerializer],
        responses={200: PaginaCuentasSerializer, **ERRORES_CONSULTA},
    )
    def get(self, request, codigo_empresa, id_plan):
        consulta = self._cuentas_autorizadas(request, codigo_empresa, id_plan)
        entrada = FiltroCuentasSerializer(data=request.query_params)
        entrada.is_valid(raise_exception=True)
        filtros = entrada.validated_data
        buscar = filtros.get("buscar", "").strip()
        if buscar:
            consulta = consulta.filter(
                Q(codigo_cuenta__icontains=buscar) | Q(nombre_cuenta__icontains=buscar)
            )
        for campo in ("estado_registro", "imputable"):
            if campo in filtros:
                consulta = consulta.filter(**{campo: filtros[campo]})

        paginador = Paginator(consulta, filtros["tamano_pagina"])
        try:
            pagina = paginador.page(filtros["pagina"])
        except EmptyPage as error:
            raise serializers.ValidationError(
                {"pagina": "La pagina solicitada no existe."}
            ) from error

        return Response(
            {
                "total": paginador.count,
                "pagina": pagina.number,
                "tamano_pagina": paginador.per_page,
                "total_paginas": paginador.num_pages,
                "resultados": CuentaConsultaSerializer(
                    pagina.object_list, many=True
                ).data,
            }
        )


class CuentaPlanView(ConsultaCuentasBaseView):
    @extend_schema(
        operation_id="consultar_cuenta_plan",
        tags=["estructura_contable"],
        description=(
            "Consulta por UUID en el plan autorizado. Conserva acceso de lectura "
            "a cuentas y planes inactivos para su historial; esta lectura no "
            "autoriza nuevas imputaciones."
        ),
        parameters=PARAMETROS_CUENTA,
        responses={200: CuentaConsultaSerializer, **ERRORES_CONSULTA},
    )
    def get(self, request, codigo_empresa, id_plan, id_cuenta):
        consulta = self._cuentas_autorizadas(request, codigo_empresa, id_plan)
        cuenta = get_object_or_404(consulta, pk=id_cuenta)
        return Response(CuentaConsultaSerializer(cuenta).data)

    @extend_schema(
        operation_id="modificar_cuenta_plan",
        tags=["estructura_contable"],
        description=(
            "Modifica nombre, padre o vigencia de una cuenta activa de 01C. "
            "Mantiene el código, la referencia PCGE y el estado. "
            "La baja conserva su flujo independiente."
        ),
        parameters=[*PARAMETROS_CUENTA, CABECERA_CSRF],
        request=EditarCuentaSerializer,
        responses={200: CuentaConsultaSerializer, **ERRORES_CONSULTA},
    )
    def patch(self, request, codigo_empresa, id_plan, id_cuenta):
        usuario = self._usuario_autorizado(request, codigo_empresa)
        SessionAuthentication().enforce_csrf(request)
        entrada = EditarCuentaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)

        try:
            cuenta = modificar_cuenta(
                codigo_empresa=codigo_empresa,
                id_plan=id_plan,
                id_cuenta=id_cuenta,
                codigo_usuario=usuario.codigo_usuario,
                cambios=entrada.validated_data,
            )
        except CuentaContable.DoesNotExist as error:
            raise Http404 from error
        except ErrorValidacionDominio as error:
            raise serializers.ValidationError(error.message_dict) from error

        return Response(CuentaConsultaSerializer(cuenta).data)
