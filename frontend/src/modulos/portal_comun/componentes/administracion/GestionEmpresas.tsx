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
        <h3 className="text-lg font-bold tracking-tight text-slate-900">
          Administración de Empresas
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Registro y consulta del maestro de empresas del sistema común.
        </p>
      </div>

      {mensaje && (
        <div
          role="status"
          className="rounded-none border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {mensaje}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-none border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-xs font-medium text-red-900"
        >
          {error}
        </div>
      )}

      {/* Formulario de registro */}
      <form
        onSubmit={(e) => void manejarCreacion(e)}
        className="space-y-5 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-6 shadow-xs"
      >
        <h4 className="border-b border-slate-100 pb-3 text-xs font-bold uppercase tracking-wider text-slate-800">
          {editando ? 'Editar empresa' : 'Registrar nueva empresa'}
        </h4>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="codigo-empresa"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 tabular-nums focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="ruc-empresa"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 tabular-nums focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
          <div>
            <label
              htmlFor="razon-social"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
          <div>
            <label
              htmlFor="empresa-prueba"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Empresa de prueba
            </label>
            <select
              id="empresa-prueba"
              value={empresaPrueba}
              onChange={(e) =>
                establecerEmpresaPrueba(e.target.value as 'S' | 'N')
              }
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            >
              <option value="N">No</option>
              <option value="S">Sí</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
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
              className="rounded-none border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar edición
            </button>
          )}
          <button
            type="submit"
            disabled={guardando}
            className="rounded-none bg-[#7d0b14] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5e080f] disabled:opacity-50"
          >
            {guardando
              ? 'Guardando…'
              : editando
                ? 'Guardar empresa'
                : 'Registrar empresa'}
          </button>
        </div>
      </form>

      {/* Tabla de empresas */}
      <div className="rounded-none border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Empresas en el catálogo
          </h4>
        </div>
        {cargando ? (
          <p className="px-6 py-6 text-xs text-slate-500">Cargando empresas…</p>
        ) : empresas.length === 0 ? (
          <p className="px-6 py-6 text-xs text-slate-500">
            No hay empresas registradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="border-b-2 border-slate-300 bg-slate-100/90">
                <tr>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Código
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    RUC
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Razón Social
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Prueba
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {empresas.map((emp) => (
                  <tr
                    key={emp.codigo_empresa}
                    className="transition-colors hover:bg-[#7d0b14]/[0.03]"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {emp.codigo_empresa}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                      {emp.ruc}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {emp.razon_social}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {emp.empresa_prueba === 'S' ? 'Sí' : 'No'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          emp.estado_registro === 'A'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            emp.estado_registro === 'A'
                              ? 'bg-emerald-600'
                              : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {emp.estado_registro === 'A' ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() => editar(emp)}
                          aria-label={`Editar empresa ${emp.codigo_empresa}`}
                          className="rounded-none border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7d0b14] hover:text-[#7d0b14] disabled:opacity-50"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() => void cambiarEstado(emp)}
                          aria-label={`${emp.estado_registro === 'A' ? 'Desactivar' : 'Activar'} empresa ${emp.codigo_empresa}`}
                          className={`rounded-none border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 ${
                            emp.estado_registro === 'A'
                              ? 'border-red-200 bg-red-50/60 text-red-800 hover:border-red-300 hover:bg-red-100'
                              : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100'
                          }`}
                        >
                          {emp.estado_registro === 'A'
                            ? 'Desactivar'
                            : 'Activar'}
                        </button>
                      </div>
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
