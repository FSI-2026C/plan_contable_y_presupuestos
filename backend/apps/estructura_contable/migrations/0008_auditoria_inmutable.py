"""Protege los eventos de auditoria contra UPDATE y DELETE en PostgreSQL."""

from django.db import migrations


def proteger_eventos(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute("""
        CREATE FUNCTION f1t_auditoria_rechazar_cambios() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'Los eventos de auditoria no se modifican ni eliminan';
        END;
        $$;
    """)
    schema_editor.execute("""
        CREATE TRIGGER f1t_auditoria_inmutable
        BEFORE UPDATE OR DELETE ON "F1T_AUDITORIA"
        FOR EACH ROW EXECUTE FUNCTION f1t_auditoria_rechazar_cambios();
    """)


def retirar_proteccion(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute("""
        DROP TRIGGER IF EXISTS f1t_auditoria_inmutable ON "F1T_AUDITORIA";
    """)
    schema_editor.execute("""
        DROP FUNCTION IF EXISTS f1t_auditoria_rechazar_cambios();
    """)


class Migration(migrations.Migration):
    dependencies = [("estructura_contable", "0007_techo_asignacion")]
    operations = [migrations.RunPython(proteger_eventos, retirar_proteccion)]
