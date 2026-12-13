"""Describe the initial API contract."""

from rest_framework import serializers


class EstadoSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=["disponible", "no_disponible"])


class EntradaEstrictaSerializer(serializers.Serializer):
    def to_internal_value(self, data):
        if isinstance(data, dict):
            desconocidos = data.keys() - self.fields.keys()
            if desconocidos:
                raise serializers.ValidationError(
                    dict.fromkeys(sorted(desconocidos), "Campo no permitido.")
                )
        return super().to_internal_value(data)
