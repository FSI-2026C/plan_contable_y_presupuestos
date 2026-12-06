"""Validate the administrative fields of the common portal."""

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as ErrorValidacionDjango
from rest_framework import serializers

from .models import AsignacionEmpresa, EmpresaComun, UsuarioAdministrado

ESTADOS = ("A", "I")


class RegistroAdministrativoSerializer(serializers.ModelSerializer):
    claves_inmutables = ()
    estado_registro = serializers.ChoiceField(choices=ESTADOS, default="A")

    def to_internal_value(self, data):
        if isinstance(data, dict):
            permitidos = set(self.fields)

            if self.partial:
                permitidos.difference_update(self.claves_inmutables)

            campos_invalidos = data.keys() - permitidos

            if campos_invalidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(campos_invalidos), "Campo no permitido.")
                )

        return super().to_internal_value(data)

    def update(self, instance, validated_data):
        if validated_data:
            for campo, valor in validated_data.items():
                setattr(instance, campo, valor)

            instance.save(update_fields=list(validated_data))

        return instance


class EmpresaAdministrativaSerializer(RegistroAdministrativoSerializer):
    claves_inmutables = ("codigo_empresa",)
    codigo_empresa = serializers.RegexField(r"\A[^/]+\Z", max_length=64)
    ruc = serializers.RegexField(r"\A[0-9]{11}\Z")
    empresa_prueba = serializers.ChoiceField(choices=("S", "N"))

    class Meta:
        model = EmpresaComun
        fields = (
            "codigo_empresa",
            "ruc",
            "razon_social",
            "empresa_prueba",
            "estado_registro",
        )


class UsuarioAdministrativoSerializer(RegistroAdministrativoSerializer):
    claves_inmutables = ("codigo_usuario",)
    codigo_usuario = serializers.RegexField(r"\A[^/]+\Z", max_length=64)
    rol_usuario = serializers.ChoiceField(choices=("ADM", "USR"), default="USR")
    correo = serializers.EmailField(max_length=254, allow_null=True, required=False)
    contrasena = serializers.CharField(
        max_length=1024, write_only=True, trim_whitespace=False
    )

    class Meta:
        model = UsuarioAdministrado
        fields = (
            "codigo_usuario",
            "nombre_usuario",
            "nombre_completo",
            "correo",
            "contrasena",
            "rol_usuario",
            "estado_registro",
        )

    def validate(self, attrs):
        if "contrasena" not in attrs:
            return attrs

        perfil = get_user_model()(
            username=attrs.get(
                "nombre_usuario", getattr(self.instance, "nombre_usuario", "")
            ),
            first_name=attrs.get(
                "nombre_completo", getattr(self.instance, "nombre_completo", "")
            ),
            email=attrs.get("correo", getattr(self.instance, "correo", None)) or "",
        )

        try:
            validate_password(attrs["contrasena"], user=perfil)
        except ErrorValidacionDjango as exc:
            raise serializers.ValidationError({"contrasena": exc.messages}) from exc

        return attrs

    def create(self, validated_data):
        validated_data["hash_contrasena"] = make_password(
            validated_data.pop("contrasena")
        )
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "contrasena" in validated_data:
            validated_data["hash_contrasena"] = make_password(
                validated_data.pop("contrasena")
            )

        return super().update(instance, validated_data)


class AsignacionAdministrativaSerializer(RegistroAdministrativoSerializer):
    claves_inmutables = ("codigo_usuario", "codigo_empresa")

    class Meta:
        model = AsignacionEmpresa
        fields = ("codigo_usuario", "codigo_empresa", "estado_registro")


class EdicionEmpresaSerializer(EmpresaAdministrativaSerializer):
    class Meta(EmpresaAdministrativaSerializer.Meta):
        fields = ("ruc", "razon_social", "empresa_prueba", "estado_registro")


class EdicionUsuarioSerializer(UsuarioAdministrativoSerializer):
    class Meta(UsuarioAdministrativoSerializer.Meta):
        fields = (
            "nombre_usuario",
            "nombre_completo",
            "correo",
            "contrasena",
            "rol_usuario",
            "estado_registro",
        )


class EdicionAsignacionSerializer(AsignacionAdministrativaSerializer):
    class Meta(AsignacionAdministrativaSerializer.Meta):
        fields = ("estado_registro",)
