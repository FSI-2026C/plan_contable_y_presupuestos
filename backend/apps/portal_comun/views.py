"""Prepare browser requests for the common portal."""

from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class CsrfView(APIView):
    """Set the CSRF cookie before the first portal write."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="preparar_csrf_portal",
        tags=["portal_comun"],
        description="Prepara la cookie CSRF del navegador para el portal común.",
        parameters=[
            OpenApiParameter(
                name="Set-Cookie",
                location=OpenApiParameter.HEADER,
                response=[204],
                description="Cookie csrftoken para las operaciones del portal.",
            )
        ],
        responses={204: None},
        auth=[],
    )
    @method_decorator(never_cache)
    def get(self, request):
        get_token(request)
        return Response(status=status.HTTP_204_NO_CONTENT)
