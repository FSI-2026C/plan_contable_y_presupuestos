"""Describe the initial API contract."""

from rest_framework import serializers


class EstadoSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=["disponible", "no_disponible"])
