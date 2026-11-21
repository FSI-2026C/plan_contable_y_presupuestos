"""Read the shared identity tables defined by the integration agreement."""

from dataclasses import dataclass

from django.db import connection


@dataclass(frozen=True)
class UsuarioComun:
    codigo_usuario: str
    nombre_usuario: str
    rol_usuario: str
    hash_contrasena: str


def buscar_usuario(*, codigo_usuario=None, nombre_usuario=None):
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT codigo_usuario, nombre_usuario, rol_usuario, hash_contrasena
            FROM fin_comun.usuario
            WHERE estado_registro = 'A'
              AND (codigo_usuario = %s OR lower(nombre_usuario) = lower(%s))
            """,
            [codigo_usuario, nombre_usuario],
        )
        fila = cursor.fetchone()

    if fila is not None:
        return UsuarioComun(*fila)

    return None


def listar_empresas(codigo_usuario, *, codigo_empresa=None):
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT empresa.codigo_empresa, empresa.razon_social
            FROM fin_comun.usuario_empresa AS asignacion
            JOIN fin_comun.empresa AS empresa USING (codigo_empresa)
            WHERE asignacion.codigo_usuario = %s
              AND asignacion.estado_registro = 'A'
              AND empresa.estado_registro = 'A'
              AND (%s::varchar IS NULL OR empresa.codigo_empresa = %s)
            ORDER BY empresa.codigo_empresa
            """,
            [codigo_usuario, codigo_empresa, codigo_empresa],
        )
        return [
            {"codigo_empresa": codigo, "razon_social": razon_social}
            for codigo, razon_social in cursor.fetchall()
        ]
