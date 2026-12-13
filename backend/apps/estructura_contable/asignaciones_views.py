"""API de techos y asignaciones con el contexto autorizado del presupuesto."""

from django.core.exceptions import ValidationError as ErrorValidacionDominio
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response

from apps.portal_comun import sesiones
from apps.portal_comun.views import ErrorPortal, error_portal

from . import asignaciones
from .models import AsignacionMensual, Presupuesto, TechoPresupuesto
from .presupuestos import (
    ERRORES_ESCRITURA_PRESUPUESTO,
    ERRORES_LECTURA_PRESUPUESTO,
    PARAMETROS_ESCRITURA_PRESUPUESTO,
    PARAMETROS_PRESUPUESTO,
    PresupuestoBaseView,
)


class ImporteExactoField(serializers.DecimalField):
    """Exige texto decimal para no introducir redondeos de numeros JSON."""

    def __init__(self, **kwargs):
        super().__init__(max_digits=18, decimal_places=2, min_value=0, **kwargs)

    def to_internal_value(self, data):
        if not isinstance(data, str):
            raise serializers.ValidationError(
                "Envie el importe como texto decimal, por ejemplo '100.00'."
            )
        return super().to_internal_value(data)


class EntradaEstrictaSerializer(serializers.Serializer):
    def to_internal_value(self, data):
        if isinstance(data, dict):
            desconocidos = data.keys() - self.fields.keys()
            if desconocidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(desconocidos), "Campo no permitido.")
                )
        return super().to_internal_value(data)


class CrearTechoSerializer(EntradaEstrictaSerializer):
    codigo_centro = serializers.CharField(max_length=24)
    importe_anual = ImporteExactoField()


class EditarTechoSerializer(EntradaEstrictaSerializer):
    importe_anual = ImporteExactoField()


class GuardarAsignacionSerializer(EntradaEstrictaSerializer):
    importe = ImporteExactoField()


class TechoSalidaSerializer(serializers.ModelSerializer):
    id_presupuesto = serializers.UUIDField(source="presupuesto_id", read_only=True)
    total_asignado = serializers.DecimalField(
        max_digits=18, decimal_places=2, read_only=True
    )
    saldo_disponible = serializers.DecimalField(
        max_digits=18, decimal_places=2, read_only=True
    )

    class Meta:
        model = TechoPresupuesto
        fields = (
            "id_techo",
            "id_presupuesto",
            "codigo_centro",
            "importe_anual",
            "total_asignado",
            "saldo_disponible",
        )
        read_only_fields = fields


class AsignacionSalidaSerializer(serializers.ModelSerializer):
    id_techo = serializers.UUIDField(source="techo_id", read_only=True)
    id_cuenta = serializers.UUIDField(source="cuenta_id", read_only=True)
    codigo_cuenta = serializers.CharField(source="cuenta.codigo_cuenta", read_only=True)
    nombre_cuenta = serializers.CharField(source="cuenta.nombre_cuenta", read_only=True)

    class Meta:
        model = AsignacionMensual
        fields = (
            "id_asignacion",
            "id_techo",
            "id_cuenta",
            "codigo_cuenta",
            "nombre_cuenta",
            "mes",
            "importe",
        )
        read_only_fields = fields


class AsignacionesBaseView(PresupuestoBaseView):
    def _presupuesto(self, request, codigo_empresa, id_plan, id_presupuesto):
        plan = self._resolver_plan(request, codigo_empresa, id_plan)
        return get_object_or_404(Presupuesto, pk=id_presupuesto, plan=plan)

    def _actor(self, request):
        usuario = sesiones.usuario_de_sesion(request)
        if usuario is None:
            raise ErrorPortal(401, "SESION_REQUERIDA", "Inicie sesion para continuar.")
        return usuario.codigo_usuario

    def _salida_techo(self, presupuesto, techo):
        actualizado = asignaciones.techos_con_totales(presupuesto).get(pk=techo.pk)
        return TechoSalidaSerializer(actualizado).data

    def handle_exception(self, exc):
        if isinstance(exc, asignaciones.ErrorAsignacion):
            return error_portal(exc.estado, exc.codigo, exc.mensaje)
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


class TechosPresupuestoView(AsignacionesBaseView):
    @extend_schema(
        operation_id="listar_techos_presupuesto",
        tags=["estructura_contable"],
        parameters=PARAMETROS_PRESUPUESTO,
        responses={
            200: TechoSalidaSerializer(many=True),
            **ERRORES_LECTURA_PRESUPUESTO,
        },
    )
    def get(self, request, codigo_empresa, id_plan, id_presupuesto):
        presupuesto = self._presupuesto(
            request, codigo_empresa, id_plan, id_presupuesto
        )
        return Response(
            TechoSalidaSerializer(
                asignaciones.techos_con_totales(presupuesto), many=True
            ).data
        )

    @extend_schema(
        operation_id="crear_techo_presupuesto",
        tags=["estructura_contable"],
        parameters=PARAMETROS_ESCRITURA_PRESUPUESTO,
        request=CrearTechoSerializer,
        responses={201: TechoSalidaSerializer, **ERRORES_ESCRITURA_PRESUPUESTO},
    )
    def post(self, request, codigo_empresa, id_plan, id_presupuesto):
        SessionAuthentication().enforce_csrf(request)
        presupuesto = self._presupuesto(
            request, codigo_empresa, id_plan, id_presupuesto
        )
        entrada = CrearTechoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        techo = asignaciones.crear_techo(
            codigo_empresa=codigo_empresa,
            id_plan=id_plan,
            id_presupuesto=id_presupuesto,
            codigo_usuario=self._actor(request),
            **entrada.validated_data,
        )
        return Response(self._salida_techo(presupuesto, techo), status=201)


class TechoPresupuestoView(AsignacionesBaseView):
    @extend_schema(
        operation_id="consultar_techo_presupuesto",
        tags=["estructura_contable"],
        parameters=PARAMETROS_PRESUPUESTO,
        responses={200: TechoSalidaSerializer, **ERRORES_LECTURA_PRESUPUESTO},
    )
    def get(self, request, codigo_empresa, id_plan, id_presupuesto, id_techo):
        presupuesto = self._presupuesto(
            request, codigo_empresa, id_plan, id_presupuesto
        )
        techo = get_object_or_404(
            asignaciones.techos_con_totales(presupuesto), pk=id_techo
        )
        return Response(TechoSalidaSerializer(techo).data)

    @extend_schema(
        operation_id="editar_techo_presupuesto",
        tags=["estructura_contable"],
        parameters=PARAMETROS_ESCRITURA_PRESUPUESTO,
        request=EditarTechoSerializer,
        responses={200: TechoSalidaSerializer, **ERRORES_ESCRITURA_PRESUPUESTO},
    )
    def patch(self, request, codigo_empresa, id_plan, id_presupuesto, id_techo):
        SessionAuthentication().enforce_csrf(request)
        presupuesto = self._presupuesto(
            request, codigo_empresa, id_plan, id_presupuesto
        )
        entrada = EditarTechoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        techo = asignaciones.actualizar_techo(
            codigo_empresa=codigo_empresa,
            id_plan=id_plan,
            id_presupuesto=id_presupuesto,
            id_techo=id_techo,
            codigo_usuario=self._actor(request),
            **entrada.validated_data,
        )
        return Response(self._salida_techo(presupuesto, techo))


class AsignacionesTechoView(AsignacionesBaseView):
    @extend_schema(
        operation_id="listar_asignaciones_techo",
        tags=["estructura_contable"],
        parameters=PARAMETROS_PRESUPUESTO,
        responses={
            200: AsignacionSalidaSerializer(many=True),
            **ERRORES_LECTURA_PRESUPUESTO,
        },
    )
    def get(self, request, codigo_empresa, id_plan, id_presupuesto, id_techo):
        presupuesto = self._presupuesto(
            request, codigo_empresa, id_plan, id_presupuesto
        )
        techo = get_object_or_404(
            TechoPresupuesto, pk=id_techo, presupuesto=presupuesto
        )
        consulta = AsignacionMensual.objects.filter(techo=techo).select_related(
            "cuenta"
        )
        return Response(AsignacionSalidaSerializer(consulta, many=True).data)


class AsignacionMesView(AsignacionesBaseView):
    @extend_schema(
        operation_id="guardar_asignacion_mensual",
        tags=["estructura_contable"],
        description=(
            "Fija un importe absoluto por techo/cuenta/mes. Repetir el mismo "
            "PUT conserva una sola asignacion y no suma el importe otra vez. "
            "Solo BOR; importes en texto decimal. La vigencia se valida "
            "al primer dia del mes del anio presupuestado."
        ),
        parameters=[
            *PARAMETROS_ESCRITURA_PRESUPUESTO,
            OpenApiParameter(
                name="mes",
                type=int,
                location=OpenApiParameter.PATH,
                enum=list(range(1, 13)),
            ),
        ],
        request=GuardarAsignacionSerializer,
        responses={
            200: AsignacionSalidaSerializer,
            201: AsignacionSalidaSerializer,
            **ERRORES_ESCRITURA_PRESUPUESTO,
        },
    )
    def put(
        self, request, codigo_empresa, id_plan, id_presupuesto, id_techo, id_cuenta, mes
    ):
        SessionAuthentication().enforce_csrf(request)
        self._presupuesto(request, codigo_empresa, id_plan, id_presupuesto)
        entrada = GuardarAsignacionSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        asignacion, creada = asignaciones.guardar_asignacion(
            codigo_empresa=codigo_empresa,
            id_plan=id_plan,
            id_presupuesto=id_presupuesto,
            id_techo=id_techo,
            id_cuenta=id_cuenta,
            mes=mes,
            codigo_usuario=self._actor(request),
            **entrada.validated_data,
        )
        return Response(
            AsignacionSalidaSerializer(asignacion).data, status=201 if creada else 200
        )
