"""Configure the accounting structure application."""

from django.apps import AppConfig


class EstructuraContableConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.estructura_contable"
    verbose_name = "Estructura contable"
