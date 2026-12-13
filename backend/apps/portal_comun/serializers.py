"""Define the public request and response fields of the common portal."""

from rest_framework import serializers


class CredencialesSerializer(serializers.Serializer):
    nombre_usuario = serializers.CharField(max_length=150)
    contrasena = serializers.CharField(
        max_length=1024, write_only=True, trim_whitespace=False
    )


class EmpresaSolicitadaSerializer(serializers.Serializer):
    codigo_empresa = serializers.CharField(max_length=64, trim_whitespace=False)


class UsuarioSerializer(serializers.Serializer):
    codigo_usuario = serializers.CharField()
    nombre_usuario = serializers.CharField()
    rol_usuario = serializers.ChoiceField(choices=["ADM", "USR"])


class EmpresaSerializer(serializers.Serializer):
    codigo_empresa = serializers.CharField()
    razon_social = serializers.CharField()


class SesionSerializer(serializers.Serializer):
    usuario = UsuarioSerializer()
    empresas = EmpresaSerializer(many=True)


class AccesoSerializer(serializers.Serializer):
    usuario = UsuarioSerializer()
    codigo_empresa = serializers.CharField()


class DetalleErrorSerializer(serializers.Serializer):
    codigo = serializers.CharField()
    mensaje = serializers.CharField()
    campos = serializers.DictField(child=serializers.JSONField())


class ErrorPortalSerializer(serializers.Serializer):
    error = DetalleErrorSerializer()
