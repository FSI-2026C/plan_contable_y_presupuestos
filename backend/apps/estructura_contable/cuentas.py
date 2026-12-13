"""Alta transaccional de cuentas dentro de un plan empresarial autorizado."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils.timezone import localdate

from .models import CuentaContable, NodoPcge, PlanContable


@transaction.atomic
def crear_cuenta(
    *,
    codigo_empresa,
    id_plan,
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

    padre = None
    if id_padre is not None:
        try:
            padre = CuentaContable.objects.get(pk=id_padre, plan=plan)
        except CuentaContable.DoesNotExist as error:
            raise ValidationError(
                {"id_padre": "El padre debe pertenecer al mismo plan."}
            ) from error

        if padre.imputable or padre.estado_registro != "A":
            raise ValidationError(
                {"id_padre": "El padre debe ser agrupador y estar activo."}
            )

        if codigo_cuenta == padre.codigo_cuenta or not codigo_cuenta.startswith(
            padre.codigo_cuenta
        ):
            raise ValidationError(
                {"id_padre": "El codigo debe extender el codigo del padre."}
            )

        if fecha_inicio < padre.fecha_inicio or (
            padre.fecha_fin is not None
            and (fecha_fin is None or fecha_fin > padre.fecha_fin)
        ):
            raise ValidationError(
                {"id_padre": "La vigencia debe estar dentro de la del padre."}
            )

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

    return cuenta
