"""Conecta las habilitaciones con cuentas persistidas y conserva su columna UUID."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("estructura_contable", "0005_cuentas_pcge")]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.AlterModelTable(
                    name="habilitacioncuentacentro", table="F1M_CUENTA_CENTRO"
                )
            ],
            database_operations=[],
        ),
        migrations.AlterField(
            model_name="habilitacioncuentacentro",
            name="plan",
            field=models.ForeignKey(
                db_column="id_plan",
                on_delete=django.db.models.deletion.PROTECT,
                related_name="habilitaciones_centro",
                to="estructura_contable.plancontable",
            ),
        ),
        migrations.RemoveConstraint(
            model_name="habilitacioncuentacentro", name="cuenta_centro_unica"
        ),
        migrations.RenameField(
            model_name="habilitacioncuentacentro",
            old_name="id_cuenta",
            new_name="cuenta",
        ),
        migrations.AlterField(
            model_name="habilitacioncuentacentro",
            name="cuenta",
            field=models.ForeignKey(
                db_column="id_cuenta",
                on_delete=django.db.models.deletion.PROTECT,
                to="estructura_contable.cuentacontable",
            ),
        ),
        migrations.AlterModelOptions(
            name="habilitacioncuentacentro",
            options={"ordering": ["cuenta_id", "codigo_centro"]},
        ),
        migrations.AddConstraint(
            model_name="habilitacioncuentacentro",
            constraint=models.UniqueConstraint(
                fields=("cuenta", "codigo_centro"), name="cuenta_centro_unica"
            ),
        ),
    ]
