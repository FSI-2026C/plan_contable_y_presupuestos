"""Manage portal identities and expiration using Django's server sessions."""

from time import time

from django.contrib.auth.hashers import check_password, make_password
from django.middleware.csrf import rotate_token
from django.utils.crypto import constant_time_compare, salted_hmac

from .repositorio import buscar_usuario

CLAVE_SESION = "portal_comun"
DURACION_SESION = 8 * 60 * 60


def autenticar(nombre_usuario, contrasena):
    usuario = buscar_usuario(nombre_usuario=nombre_usuario)

    if usuario is None:
        make_password(contrasena)
        return None

    if check_password(contrasena, usuario.hash_contrasena):
        return usuario

    return None


def iniciar_sesion(request, usuario):
    request.session.cycle_key()
    request.session[CLAVE_SESION] = {
        "codigo_usuario": usuario.codigo_usuario,
        "vence_en": int(time()) + DURACION_SESION,
        "firma": _firma(usuario),
    }
    rotate_token(request)


def cerrar_sesion(request):
    if request.session.pop(CLAVE_SESION, None) is not None:
        request.session.cycle_key()
        rotate_token(request)


def usuario_de_sesion(request):
    sesion = request.session.get(CLAVE_SESION)

    if sesion is None:
        return None

    if time() >= sesion["vence_en"]:
        cerrar_sesion(request)
        return None

    usuario = buscar_usuario(codigo_usuario=sesion["codigo_usuario"])

    if usuario is None or not constant_time_compare(sesion["firma"], _firma(usuario)):
        cerrar_sesion(request)
        return None

    return usuario


def _firma(usuario):
    return salted_hmac(
        "portal_comun.sesion", usuario.hash_contrasena, algorithm="sha256"
    ).hexdigest()
