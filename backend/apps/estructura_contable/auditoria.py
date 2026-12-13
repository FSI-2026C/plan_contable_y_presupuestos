"""Registro de eventos dentro de la misma transaccion del cambio de negocio."""

from django.core.exceptions import ValidationError

from .models import EventoAuditoria


def registrar_evento(
    *, entidad, identificador, accion, codigo_usuario, cambios, motivo=""
):
    """Inserta campos de negocio elegidos por el servicio, sin copiar la peticion."""
    if not isinstance(codigo_usuario, str) or not codigo_usuario.strip():
        raise ValidationError(
            {"codigo_usuario": "La operacion requiere un actor identificado."}
        )
    evento = EventoAuditoria(
        entidad=entidad,
        identificador_registro=identificador,
        accion=accion,
        codigo_usuario=codigo_usuario,
        cambios=cambios,
        motivo=motivo,
    )
    evento.full_clean()
    evento.save(force_insert=True)
    return evento
