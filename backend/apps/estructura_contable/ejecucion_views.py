"""Vista DRF para la consulta mensual de presupuesto vs. ejecución."""

from django.core.exceptions import ValidationError as ErrorValidacionDominio
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from apps.portal_comun.views import error_portal

from . import ejecucion
from .presupuestos import (
    ERRORES_LECTURA_PRESUPUESTO,
    PARAMETROS_PRESUPUESTO,
    PresupuestoBaseView,
)


class ConsultaEjecucionMensualSerializer(serializers.Serializer):
    id_cuenta = serializers.UUIDField()
    codigo_centro = serializers.CharField(max_length=24, trim_whitespace=True)
    anio = serializers.IntegerField(min_value=2000, max_value=2100)
    mes = serializers.IntegerField(min_value=1, max_value=12)

    def to_internal_value(self, data):
        desconocidos = set(data) - set(self.fields)
        if desconocidos:
            raise serializers.ValidationError(
                dict.fromkeys(sorted(desconocidos), "Parámetro no permitido.")
            )
        return super().to_internal_value(dict(data.items()))

    def validate_codigo_centro(self, value):
        codigo = value.strip()
        if not codigo:
            raise serializers.ValidationError(
                "El código del centro de costo es obligatorio."
            )
        return codigo


class EjecucionMensualSerializer(serializers.Serializer):
    codigo_empresa = serializers.CharField()
    id_plan = serializers.UUIDField()
    codigo_plan = serializers.CharField()
    id_presupuesto = serializers.UUIDField()
    codigo_presupuesto = serializers.CharField()
    anio = serializers.IntegerField()
    mes = serializers.IntegerField()
    codigo_moneda = serializers.CharField()
    simbolo_moneda = serializers.CharField()
    id_cuenta = serializers.UUIDField()
    codigo_cuenta = serializers.CharField()
    nombre_cuenta = serializers.CharField()
    naturaleza = serializers.RegexField(r"\A[DA]\Z")
    codigo_centro = serializers.CharField()
    nombre_centro = serializers.CharField()
    tiene_asignacion = serializers.BooleanField()
    presupuestado = serializers.DecimalField(max_digits=18, decimal_places=2)
    ejecutado = serializers.DecimalField(max_digits=18, decimal_places=2)
    diferencia = serializers.DecimalField(max_digits=18, decimal_places=2)
    cantidad_movimientos = serializers.IntegerField(min_value=0)
    origen_ejecucion = serializers.CharField()
    fuente_ejecucion = serializers.CharField()
    informativa = serializers.BooleanField()


class EjecucionMensualView(PresupuestoBaseView):
    def handle_exception(self, exc):
        if isinstance(exc, ejecucion.ErrorEjecucion):
            return error_portal(exc.estado, exc.codigo, exc.mensaje, exc.campos)

        if isinstance(exc, ErrorValidacionDominio):
            campos = (
                exc.message_dict
                if hasattr(exc, "message_dict")
                else {"detalle": exc.messages}
            )
            return error_portal(
                400, "SOLICITUD_INVALIDA", "Revise la solicitud.", campos
            )

        return super().handle_exception(exc)

    @extend_schema(
        operation_id="consultar_ejecucion_mensual",
        tags=["estructura_contable"],
        description=(
            "Consulta informativa mensual que compara el monto presupuestado del "
            "presupuesto aprobado (APR) con la ejecución contabilizada en "
            "f2.f2t_asiento_cab / f2.f2t_asiento_det y devuelve la diferencia exacta "
            "con dos decimales en PEN."
        ),
        parameters=[
            *PARAMETROS_PRESUPUESTO,
            ConsultaEjecucionMensualSerializer,
        ],
        responses={
            200: EjecucionMensualSerializer,
            **ERRORES_LECTURA_PRESUPUESTO,
        },
    )
    def get(self, request, codigo_empresa, id_plan):
        plan = self._resolver_plan(request, codigo_empresa, id_plan)
        entrada = ConsultaEjecucionMensualSerializer(data=request.query_params)
        entrada.is_valid(raise_exception=True)
        resultado = ejecucion.consultar_ejecucion_mensual(
            codigo_empresa=codigo_empresa,
            id_plan=plan.pk,
            **entrada.validated_data,
        )
        return Response(EjecucionMensualSerializer(resultado).data)
