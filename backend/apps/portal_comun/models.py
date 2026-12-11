"""Map the identity tables maintained by the shared database integrator."""

from django.db import models


class EmpresaComun(models.Model):
    codigo_empresa = models.CharField(max_length=64, primary_key=True)
    ruc = models.CharField(max_length=11)
    razon_social = models.CharField(max_length=200)
    empresa_prueba = models.CharField(max_length=1)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        managed = False
        db_table = '"fin_comun"."empresa"'
        ordering = ["codigo_empresa"]


class UsuarioAdministrado(models.Model):
    codigo_usuario = models.CharField(max_length=64, primary_key=True)
    nombre_usuario = models.CharField(max_length=150)
    nombre_completo = models.CharField(max_length=200)
    correo = models.EmailField(max_length=254, null=True)
    hash_contrasena = models.CharField(max_length=255)
    rol_usuario = models.CharField(max_length=3, default="USR")
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        managed = False
        db_table = '"fin_comun"."usuario"'
        ordering = ["codigo_usuario"]


class AsignacionEmpresa(models.Model):
    pk = models.CompositePrimaryKey("codigo_usuario", "codigo_empresa")
    codigo_usuario = models.CharField(max_length=64)
    codigo_empresa = models.CharField(max_length=64)
    estado_registro = models.CharField(max_length=1, default="A")

    class Meta:
        managed = False
        db_table = '"fin_comun"."usuario_empresa"'
        ordering = ["codigo_usuario", "codigo_empresa"]
