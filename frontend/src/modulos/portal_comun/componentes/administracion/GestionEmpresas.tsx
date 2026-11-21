import React, { useEffect, useState } from 'react';
import {
  crearEmpresaAdmin,
  listarEmpresasAdmin,
} from '../../api/administracion';
import type { Empresa } from '../../api/sesion';

export function GestionEmpresas() {
  const [empresas, establecerEmpresas] = useState<Empresa[]>([]);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [codigoEmpresa, establecerCodigoEmpresa] = useState<string>('');
  const [razonSocial, establecerRazonSocial] = useState<string>('');
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [error, establecerError] = useState<string | null>(null);

  const cargarEmpresas = async () => {
    establecerCargando(true);

    try {
      const lista = await listarEmpresasAdmin();

      establecerEmpresas(lista);
    } finally {
      establecerCargando(false);
    }
  };

  useEffect(() => {
    let montado = true;

    async function inicializar() {
      try {
        const lista = await listarEmpresasAdmin();

        if (montado) {
          establecerEmpresas(lista);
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
  }, []);

  const manejarCreacion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    establecerMensaje(null);
    establecerError(null);

    const res = await crearEmpresaAdmin({
      codigo_empresa: codigoEmpresa.trim(),
      razon_social: razonSocial.trim(),
      activo: true,
    });

    if (res.exito) {
      establecerMensaje('Empresa registrada exitosamente.');
      establecerCodigoEmpresa('');
      establecerRazonSocial('');
      await cargarEmpresas();
    } else {
      establecerError(res.mensaje ?? 'Error al registrar la empresa.');
    }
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
          Registrar nueva empresa
        </h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="codigo-empresa"
              className="block text-xs font-medium text-slate-700"
            >
              Código de empresa
            </label>
            <input
              id="codigo-empresa"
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
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#650910]"
          >
            Registrar empresa
          </button>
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
                    Razón Social
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {empresas.map((emp) => (
                  <tr key={emp.codigo_empresa} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-medium text-slate-900">
                      {emp.codigo_empresa}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {emp.razon_social}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Activa
                      </span>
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
