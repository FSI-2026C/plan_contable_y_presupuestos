import React, { useEffect, useState } from 'react';
import {
  crearEmpresaAdmin,
  editarEmpresaAdmin,
  listarEmpresasAdmin,
  type EmpresaAdministrativa,
} from '../../api/administracion';
import { useSesion } from '../../contexto/useSesion';

export function GestionEmpresas() {
  const { invalidarSesion, refrescarSesion } = useSesion();
  const [editando, establecerEditando] = useState<EmpresaAdministrativa | null>(
    null,
  );
  const [guardando, establecerGuardando] = useState(false);
  const [empresas, establecerEmpresas] = useState<EmpresaAdministrativa[]>([]);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [codigoEmpresa, establecerCodigoEmpresa] = useState<string>('');
  const [ruc, establecerRuc] = useState<string>('');
  const [razonSocial, establecerRazonSocial] = useState<string>('');
  const [empresaPrueba, establecerEmpresaPrueba] = useState<'S' | 'N'>('N');
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [error, establecerError] = useState<string | null>(null);

  const cargarEmpresas = async () => {
    establecerCargando(true);

    try {
      const resultado = await listarEmpresasAdmin();

      if (resultado.exito) {
        establecerEmpresas(resultado.datos);
      } else {
        if (resultado.sesionVencida) {
          invalidarSesion();
        }

        establecerError(resultado.mensaje);
      }
    } finally {
      establecerCargando(false);
    }
  };

  useEffect(() => {
    let montado = true;

    async function inicializar() {
      try {
        const resultado = await listarEmpresasAdmin();

        if (montado) {
          if (resultado.exito) {
            establecerEmpresas(resultado.datos);
          } else {
            if (resultado.sesionVencida) {
              invalidarSesion();
            }

            establecerError(resultado.mensaje);
          }
        }
      } finally {
        if (montado) {
          establecerCargando(false);
        }
      }
    }

    void inicializar();

    return () => {
      montado = false;
    };
  }, [invalidarSesion]);

  const manejarCreacion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    establecerMensaje(null);
    establecerError(null);

    establecerGuardando(true);
    const datos = {
      ruc: ruc.trim(),
      razon_social: razonSocial.trim(),
      empresa_prueba: empresaPrueba,
      estado_registro: editando?.estado_registro ?? 'A',
    };
    const res = editando
      ? await editarEmpresaAdmin(editando.codigo_empresa, datos)
      : await crearEmpresaAdmin({
          ...datos,
          codigo_empresa: codigoEmpresa.trim(),
        });
    establecerGuardando(false);

    if (res.exito) {
      establecerMensaje(
        editando ? 'Empresa actualizada.' : 'Empresa registrada exitosamente.',
      );
      establecerEditando(null);
      establecerCodigoEmpresa('');
      establecerRuc('');
      establecerRazonSocial('');
      establecerEmpresaPrueba('N');
      await cargarEmpresas();
      await refrescarSesion();
    } else {
      if (res.sesionVencida) {
        invalidarSesion();
      }

      establecerError(res.mensaje);
    }
  };

  const editar = (empresa: EmpresaAdministrativa) => {
    establecerEditando(empresa);
    establecerCodigoEmpresa(empresa.codigo_empresa);
    establecerRuc(empresa.ruc);
    establecerRazonSocial(empresa.razon_social);
    establecerEmpresaPrueba(empresa.empresa_prueba);
    establecerMensaje(null);
    establecerError(null);
  };

  const cambiarEstado = async (empresa: EmpresaAdministrativa) => {
    const estado = empresa.estado_registro === 'A' ? 'I' : 'A';

    if (
      !window.confirm(
        `¿${estado === 'I' ? 'Desactivar' : 'Activar'} la empresa ${empresa.codigo_empresa}?`,
      )
    ) {
      return;
    }

    establecerGuardando(true);
    establecerError(null);
    establecerMensaje(null);
    const resultado = await editarEmpresaAdmin(empresa.codigo_empresa, {
      estado_registro: estado,
    });
    establecerGuardando(false);

    if (!resultado.exito) {
      if (resultado.sesionVencida) {
        invalidarSesion();
      }

      establecerError(resultado.mensaje);

      return;
    }

    establecerEditando(null);
    establecerCodigoEmpresa('');
    establecerRuc('');
    establecerRazonSocial('');
    establecerMensaje('Estado de la empresa actualizado.');
    await cargarEmpresas();
    await refrescarSesion();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h3 className="text-lg font-bold text-slate-900">
          Administración de Empresas
        </h3>
        <p className="text-xs text-slate-500">
          Registro y consulta del maestro de empresas del sistema común.
        </p>
      </div>

      {mensaje && (
        <div
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200"
        >
          {mensaje}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-xs text-red-800 border border-red-200"
        >
          {error}
        </div>
      )}

      {/* Formulario de registro */}
      <form
        onSubmit={(e) => void manejarCreacion(e)}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h4 className="text-sm font-semibold text-slate-800">
          {editando ? 'Editar empresa' : 'Registrar nueva empresa'}
        </h4>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="codigo-empresa"
              className="block text-xs font-medium text-slate-700"
            >
              Código de empresa
            </label>
            <input
              id="codigo-empresa"
              disabled={!!editando || guardando}
              type="text"
              required
              placeholder="EMP-03"
              value={codigoEmpresa}
              onChange={(e) => establecerCodigoEmpresa(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="ruc-empresa"
              className="block text-xs font-medium text-slate-700"
            >
              RUC
            </label>
            <input
              id="ruc-empresa"
              type="text"
              required
              placeholder="20123456789"
              value={ruc}
              onChange={(e) => establecerRuc(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="razon-social"
              className="block text-xs font-medium text-slate-700"
            >
              Razón social
            </label>
            <input
              id="razon-social"
              type="text"
              required
              placeholder="Comercial Andina S.A.C."
              value={razonSocial}
              onChange={(e) => establecerRazonSocial(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="empresa-prueba"
              className="block text-xs font-medium text-slate-700"
            >
              Empresa de prueba
            </label>
            <select
              id="empresa-prueba"
              value={empresaPrueba}
              onChange={(e) =>
                establecerEmpresaPrueba(e.target.value as 'S' | 'N')
              }
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="N">No</option>
              <option value="S">Sí</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={guardando}
            className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#650910]"
          >
            {guardando
              ? 'Guardando…'
              : editando
                ? 'Guardar empresa'
                : 'Registrar empresa'}
          </button>
          {editando && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => {
                establecerEditando(null);
                establecerCodigoEmpresa('');
                establecerRuc('');
                establecerRazonSocial('');
                establecerEmpresaPrueba('N');
              }}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {/* Tabla de empresas */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-800 mb-3">
          Empresas en el catálogo
        </h4>
        {cargando ? (
          <p className="text-xs text-slate-500">Cargando empresas…</p>
        ) : empresas.length === 0 ? (
          <p className="text-xs text-slate-500">No hay empresas registradas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Código
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    RUC
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Razón Social
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Prueba
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Estado
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {empresas.map((emp) => (
                  <tr key={emp.codigo_empresa} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-medium text-slate-900">
                      {emp.codigo_empresa}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {emp.ruc}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {emp.razon_social}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {emp.empresa_prueba === 'S' ? 'Sí' : 'No'}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          emp.estado_registro === 'A'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {emp.estado_registro === 'A' ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="px-3 py-2 space-x-3">
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => editar(emp)}
                        aria-label={`Editar empresa ${emp.codigo_empresa}`}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => void cambiarEstado(emp)}
                        aria-label={`${emp.estado_registro === 'A' ? 'Desactivar' : 'Activar'} empresa ${emp.codigo_empresa}`}
                      >
                        {emp.estado_registro === 'A' ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
