"""Expose module routes and development documentation."""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/comun/v1/", include("apps.portal_comun.urls")),
    path("api/v1/", include("apps.estructura_contable.urls")),
]

if settings.DEBUG:
    urlpatterns += [
        path("api/esquema/", SpectacularAPIView.as_view(), name="esquema"),
        path(
            "api/documentacion/",
            SpectacularSwaggerView.as_view(url_name="esquema"),
            name="documentacion",
        ),
    ]
