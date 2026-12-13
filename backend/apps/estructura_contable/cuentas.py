"""Escrituras transaccionales de cuentas en un plan autorizado."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils.timezone import localdate

from . import auditoria
from .models import (
    AsignacionMensual,
    CuentaContable,
    HabilitacionCuentaCentro,
    NodoPcge,
    PlanContable,
)


@transaction.atomic
def crear_cuenta(
    *,
    codigo_empresa,
    id_plan,
    codigo_usuario,
    codigo_cuenta,
    nombre_cuenta,
    codigo_pcge,
    naturaleza,
    fecha_inicio,
    fecha_fin=None,
    id_padre=None,
    imputable=True,
    requiere_centro=False,
    presupuestable=False,
):
    """Crea una cuenta activa; el llamador debe autorizar la empresa y el rol."""
    plan = _bloquear_plan(codigo_empresa, id_plan)

    if fecha_inicio < plan.fecha_inicio or (
        plan.fecha_fin is not None and (fecha_fin is None or fecha_fin > plan.fecha_fin)
    ):
        raise ValidationError(
            {"fecha_inicio": "La vigencia debe estar dentro del plan."}
        )

    try:
        nodo = NodoPcge.objects.get(pk=codigo_pcge)
    except NodoPcge.DoesNotExist as error:
        raise ValidationError(
            {"codigo_pcge": "La referencia PCGE no existe."}
        ) from error

    if not isinstance(codigo_cuenta, str) or not codigo_cuenta.startswith(codigo_pcge):
        raise ValidationError(
            {"codigo_cuenta": "El codigo debe conservar el prefijo PCGE."}
        )

    if CuentaContable.objects.filter(plan=plan, codigo_cuenta=codigo_cuenta).exists():
        raise ValidationError({"codigo_cuenta": "El codigo ya existe en este plan."})

    padre = _validar_padre(plan, id_padre, codigo_cuenta, fecha_inicio, fecha_fin)

    if imputable and (
        len(codigo_cuenta) <= len(codigo_pcge)
        or NodoPcge.objects.filter(padre=nodo).exists()
    ):
        raise ValidationError(
            {"codigo_cuenta": "Use detalle empresarial de una referencia PCGE final."}
        )

    cuenta = CuentaContable(
        plan=plan,
        codigo_cuenta=codigo_cuenta,
        nombre_cuenta=nombre_cuenta,
        nodo_pcge=nodo,
        padre=padre,
        naturaleza=naturaleza,
        imputable=imputable,
        requiere_centro=requiere_centro,
        presupuestable=presupuestable,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        estado_registro="A",
    )
    cuenta.full_clean(validate_unique=False, validate_constraints=False)

    if not imputable and (requiere_centro or presupuestable):
        raise ValidationError(
            {"imputable": "Una agrupadora no admite imputaciones ni presupuesto."}
        )

    if fecha_fin is not None and fecha_fin < fecha_inicio:
        raise ValidationError(
            {"fecha_fin": "La fecha final no puede ser anterior al inicio."}
        )

    try:
        with transaction.atomic():
            cuenta.save(force_insert=True)
    except IntegrityError as error:
        if (
            getattr(getattr(error.__cause__, "diag", None), "constraint_name", None)
            == "cuenta_plan_codigo_unico"
        ):
            raise ValidationError(
                {"codigo_cuenta": "El codigo ya existe en este plan."}
            ) from error
        raise

    auditoria.registrar_evento(
        entidad="CUENTA",
        identificador=cuenta.pk,
        accion="CREAR",
        codigo_usuario=codigo_usuario,
        cambios={
            "id_plan": str(plan.pk),
            "codigo_cuenta": cuenta.codigo_cuenta,
            "nombre_cuenta": cuenta.nombre_cuenta,
            "codigo_pcge": cuenta.nodo_pcge_id,
            "id_cuenta_padre": str(cuenta.padre_id) if cuenta.padre_id else None,
            "naturaleza": cuenta.naturaleza,
            "imputable": cuenta.imputable,
            "requiere_centro": cuenta.requiere_centro,
            "presupuestable": cuenta.presupuestable,
            "fecha_inicio": cuenta.fecha_inicio.isoformat(),
            "fecha_fin": cuenta.fecha_fin.isoformat() if cuenta.fecha_fin else None,
            "estado_registro": cuenta.estado_registro,
        },
    )

    return cuenta


def _bloquear_plan(codigo_empresa, id_plan):
    try:
        plan = PlanContable.objects.select_for_update().get(
            pk=id_plan, codigo_empresa=codigo_empresa
        )
    except PlanContable.DoesNotExist as error:
        raise ValidationError(
            {"id_plan": "El plan no pertenece a la empresa."}
        ) from error

    hoy = localdate()
    if (
        plan.estado_registro != "A"
        or plan.fecha_inicio > hoy
        or (plan.fecha_fin is not None and plan.fecha_fin < hoy)
    ):
        raise ValidationError({"id_plan": "El plan no esta activo o vigente."})

    return plan


def _validar_padre(
    plan, id_padre, codigo_cuenta, fecha_inicio, fecha_fin, cuenta_id=None
):
    if id_padre is None:
        return None

    campo = "id_padre" if cuenta_id is None else "id_cuenta_padre"

    try:
        padre = CuentaContable.objects.get(pk=id_padre, plan=plan)
    except CuentaContable.DoesNotExist as error:
        raise ValidationError(
            {campo: "El padre debe pertenecer al mismo plan."}
        ) from error

    if cuenta_id is not None:
        _validar_ancestros(plan, padre, cuenta_id)

    if padre.imputable or padre.estado_registro != "A":
        raise ValidationError({campo: "El padre debe ser agrupador y estar activo."})

    if codigo_cuenta == padre.codigo_cuenta or not codigo_cuenta.startswith(
        padre.codigo_cuenta
    ):
        raise ValidationError({campo: "El codigo debe extender el codigo del padre."})

    if fecha_inicio < padre.fecha_inicio or (
        padre.fecha_fin is not None
        and (fecha_fin is None or fecha_fin > padre.fecha_fin)
    ):
        raise ValidationError({campo: "La vigencia debe estar dentro de la del padre."})

    return padre


def _validar_ancestros(plan, padre, cuenta_id):
    visitados = {cuenta_id}

    while padre is not None:
        if padre.pk in visitados:
            raise ValidationError(
                {"id_cuenta_padre": "La jerarquía contiene un ciclo."}
            )

        if padre.plan_id != plan.pk:
            raise ValidationError(
                {"id_cuenta_padre": "El ancestro pertenece a otro plan."}
            )

        visitados.add(padre.pk)
        padre = padre.padre


CAMPOS_EDITABLES = {
    "nombre_cuenta": "nombre_cuenta",
    "id_cuenta_padre": "padre_id",
    "fecha_inicio": "fecha_inicio",
    "fecha_fin": "fecha_fin",
}


@transaction.atomic
def modificar_cuenta(*, codigo_empresa, id_plan, id_cuenta, codigo_usuario, cambios):
    plan = _bloquear_plan(codigo_empresa, id_plan)
    cuenta = CuentaContable.objects.select_for_update().get(plan=plan, pk=id_cuenta)

    if cuenta.estado_registro != "A":
        raise ValidationError({"id_cuenta": "Solo se pueden editar cuentas activas."})

    desconocidos = cambios.keys() - CAMPOS_EDITABLES.keys()

    if desconocidos:
        raise ValidationError(dict.fromkeys(desconocidos, "Campo no permitido."))

    diferencias = {}

    for campo, valor in cambios.items():
        atributo = CAMPOS_EDITABLES[campo]
        anterior = getattr(cuenta, atributo)

        if anterior != valor:
            diferencias[campo] = {
                "anterior": str(anterior) if anterior is not None else None,
                "nuevo": str(valor) if valor is not None else None,
            }
            setattr(cuenta, atributo, valor)

    if not diferencias:
        return cuenta

    _validar_edicion(cuenta, plan)
    cuenta.save(update_fields=[CAMPOS_EDITABLES[campo] for campo in diferencias])
    auditoria.registrar_evento(
        entidad="CUENTA",
        identificador=cuenta.pk,
        accion="ACTUALIZAR",
        codigo_usuario=codigo_usuario,
        cambios=diferencias,
    )
    return cuenta


@transaction.atomic
def desactivar_cuenta(*, codigo_empresa, id_plan, id_cuenta, codigo_usuario):
    """Inactivate an account and its center links without deleting history."""
    plan = _bloquear_plan(codigo_empresa, id_plan)
    cuenta = CuentaContable.objects.select_for_update().get(plan=plan, pk=id_cuenta)

    if cuenta.estado_registro != "A":
        raise ValidationError({"id_cuenta": "La cuenta ya está inactiva."})

    if CuentaContable.objects.filter(padre=cuenta, estado_registro="A").exists():
        raise ValidationError(
            {"id_cuenta": "Desactive primero las cuentas hijas activas."}
        )

    if AsignacionMensual.objects.filter(
        cuenta=cuenta, techo__presupuesto__estado_presupuesto="BOR"
    ).exists():
        raise ValidationError(
            {"id_cuenta": "La cuenta tiene asignaciones en presupuestos BOR."}
        )

    relaciones = HabilitacionCuentaCentro.objects.select_for_update().filter(
        cuenta=cuenta, estado_registro="A"
    )
    centros_inactivados = list(relaciones.values_list("codigo_centro", flat=True))
    relaciones.update(estado_registro="I")
    cuenta.estado_registro = "I"
    cuenta.save(update_fields=["estado_registro"])
    auditoria.registrar_evento(
        entidad="CUENTA",
        identificador=cuenta.pk,
        accion="BAJA_LOGICA",
        codigo_usuario=codigo_usuario,
        cambios={
            "estado_anterior": "A",
            "estado_registro": "I",
            "habilitaciones_centro_inactivadas": centros_inactivados,
        },
    )
    return cuenta


def _validar_edicion(cuenta, plan):
    cuenta.full_clean(validate_unique=False, validate_constraints=False)
    inicio, fin = cuenta.fecha_inicio, cuenta.fecha_fin

    if fin is not None and fin < inicio:
        raise ValidationError(
            {"fecha_fin": "La fecha final no puede ser anterior al inicio."}
        )

    if inicio < plan.fecha_inicio or (
        plan.fecha_fin is not None and (fin is None or fin > plan.fecha_fin)
    ):
        raise ValidationError(
            {"fecha_inicio": "La vigencia debe estar dentro del plan."}
        )

    _validar_padre(plan, cuenta.padre_id, cuenta.codigo_cuenta, inicio, fin, cuenta.pk)

    fuera_de_vigencia = Q(fecha_inicio__lt=inicio)

    if fin is not None:
        fuera_de_vigencia |= Q(fecha_fin__isnull=True) | Q(fecha_fin__gt=fin)

    if CuentaContable.objects.filter(padre=cuenta).filter(fuera_de_vigencia).exists():
        raise ValidationError(
            {"fecha_fin": "La vigencia debe cubrir la de las cuentas hijas."}
        )
