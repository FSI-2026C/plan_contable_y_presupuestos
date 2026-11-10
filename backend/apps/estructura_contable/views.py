"""Expose operational endpoints for the initial integration."""

import logging

from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import EstadoSerializer

logger = logging.getLogger(__name__)


class EstadoView(APIView):
    """Report readiness without exposing database details."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        operation_id="consultar_estado",
        tags=["estructura_contable"],
        responses={200: EstadoSerializer, 503: EstadoSerializer},
        auth=[],
    )
    def get(self, request):
        """Check database availability before declaring the service ready."""
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except DatabaseError:
            logger.exception("Database readiness check failed")
            return Response({"estado": "no_disponible"}, status=503)

        return Response({"estado": "disponible"})
