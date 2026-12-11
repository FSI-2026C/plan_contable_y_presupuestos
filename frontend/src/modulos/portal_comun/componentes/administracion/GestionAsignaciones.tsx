import React, { useEffect, useState } from 'react';
import {
  crearAsignacionAdmin,
  editarAsignacionAdmin,
  listarAsignacionesAdmin,
  listarEmpresasAdmin,
  listarUsuariosAdmin,
  type AsignacionAdministrativa,
  type EmpresaAdministrativa,
  type UsuarioAdministrativo,
} from '../../api/administracion';
import { useSesion } from '../../contexto/useSesion';

export function GestionAsignaciones() {
  const { invalidarSesion, refrescarSesion } = useSesion();
  const [guardando, establecerGuardando] = useState(false);
  const [asignaciones, establecerAsignaciones] = useState<
    AsignacionAdministrativa[]
  >([]);
  const [empresas, establecerEmpresas] = useState<EmpresaAdministrativa[]>([]);
  const [usuarios, establecerUsuarios] = useState<UsuarioAdministrativo[]>([]);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [usuarioSeleccionado, establecerUsuarioSeleccionado] =
    useState<string>('');
  const [empresaSeleccionada, establecerEmpresaSeleccionada] =
    useState<string>('');
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [error, establecerError] = useState<string | null>(null);

  const cargarDatos = async () => {
    establecerCargando(true);

    try {
      const [resAsigs, resEmps, resUsrs] = await Promise.all([
        listarAsignacionesAdmin(),
        listarEmpresasAdmin(),
        listarUsuariosAdmin(),
      ]);

      if (!resAsigs.exito) {
        if (resAsigs.sesionVencida) {
          invalidarSesion();
        }

        establecerError(resAsigs.mensaje);
      } else {
        establecerAsignaciones(resAsigs.datos);
      }

      if (!resEmps.exito) {
        if (resEmps.sesionVencida) {
          invalidarSesion();
        }

        establecerError(resEmps.mensaje);
      } else {
        establecerEmpresas(resEmps.datos);
        const primeraEmpresa = resEmps.datos[0];

        if (primeraEmpresa && !empresaSeleccionada) {
          establecerEmpresaSeleccionada(primeraEmpresa.codigo_empresa);
        }
      }

      if (!resUsrs.exito) {
        if (resUsrs.sesionVencida) {
          invalidarSesion();
        }

        establecerError(resUsrs.mensaje);
      } else {
        establecerUsuarios(resUsrs.datos);
        const primerUsuario = resUsrs.datos[0];

        if (primerUsuario && !usuarioSeleccionado) {
          establecerUsuarioSeleccionado(primerUsuario.codigo_usuario);
        }
      }
    } finally {
      establecerCargando(false);
    }
  };

  useEffect(() => {
    let montado = true;

    async function inicializar() {
      try {
        const [resAsigs, resEmps, resUsrs] = await Promise.all([
          listarAsignacionesAdmin(),
          listarEmpresasAdmin(),
          listarUsuariosAdmin(),
        ]);

        if (montado) {
          if (resAsigs.exito) {
            establecerAsignaciones(resAsigs.datos);
          } else {
            if (resAsigs.sesionVencida) {
              invalidarSesion();
            }

            establecerError(resAsigs.mensaje);
          }

          if (resEmps.exito) {
            establecerEmpresas(resEmps.datos);
            const primeraEmpresa = resEmps.datos[0];

            if (primeraEmpresa) {
              establecerEmpresaSeleccionada(primeraEmpresa.codigo_empresa);
            }
          } else {
            if (resEmps.sesionVencida) {
              invalidarSesion();
            }

            establecerError(resEmps.mensaje);
          }

          if (resUsrs.exito) {
            establecerUsuarios(resUsrs.datos);
            const primerUsuario = resUsrs.datos[0];

            if (primerUsuario) {
              establecerUsuarioSeleccionado(primerUsuario.codigo_usuario);
            }
          } else {
            if (resUsrs.sesionVencida) {
              invalidarSesion();
            }

            establecerError(resUsrs.mensaje);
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

  const manejarAsignacion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    establecerMensaje(null);
    establecerError(null);

    if (!usuarioSeleccionado || !empresaSeleccionada) {
      establecerError('Seleccione usuario y empresa.');

      return;
    }

    establecerGuardando(true);
    const res = await crearAsignacionAdmin({
      codigo_usuario: usuarioSeleccionado,
      codigo_empresa: empresaSeleccionada,
      estado_registro: 'A',
    });
    establecerGuardando(false);

    if (res.exito) {
      establecerMensaje('Asignación creada exitosamente.');
      await cargarDatos();
      await refrescarSesion();
    } else {
      if (res.sesionVencida) {
        invalidarSesion();
      }

      establecerError(res.mensaje);
    }
  };

  const cambiarEstado = async (asignacion: AsignacionAdministrativa) => {
    const estado = asignacion.estado_registro === 'A' ? 'I' : 'A';

    if (
      !window.confirm(
        `¿${estado === 'I' ? 'Revocar' : 'Reactivar'} el acceso de ${asignacion.codigo_usuario} a ${asignacion.codigo_empresa}?`,
      )
    ) {
      return;
    }

    establecerGuardando(true);
    establecerError(null);
    establecerMensaje(null);
    const resultado = await editarAsignacionAdmin(
      asignacion.codigo_usuario,
      asignacion.codigo_empresa,
      estado,
    );
    establecerGuardando(false);

    if (!resultado.exito) {
      if (resultado.sesionVencida) {
        invalidarSesion();
      }

      establecerError(resultado.mensaje);

      return;
    }

    establecerMensaje(
      estado === 'I' ? 'Acceso revocado.' : 'Acceso reactivado.',
    );
    await cargarDatos();
    await refrescarSesion();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h3 className="text-lg font-bold text-slate-900">
          Asignación de Empresas a Usuarios
        </h3>
        <p className="text-xs text-slate-500">
          Control de acceso que define qué empresas puede consultar cada usuario
          en el ERP.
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

      {/* Formulario de asignación */}
      <form
        onSubmit={(e) => void manejarAsignacion(e)}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h4 className="text-sm font-semibold text-slate-800">
          Crear nueva asignación
        </h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="usuario-asignacion"
              className="block text-xs font-medium text-slate-700"
            >
              Usuario
            </label>
            <select
              id="usuario-asignacion"
              value={usuarioSeleccionado}
              onChange={(e) => establecerUsuarioSeleccionado(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            >
              {usuarios.map((u) => (
                <option key={u.codigo_usuario} value={u.codigo_usuario}>
                  {u.codigo_usuario} - {u.nombre_usuario} ({u.rol_usuario})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="empresa-asignacion"
              className="block text-xs font-medium text-slate-700"
            >
              Empresa a autorizar
            </label>
            <select
              id="empresa-asignacion"
              value={empresaSeleccionada}
              onChange={(e) => establecerEmpresaSeleccionada(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            >
              {empresas.map((emp) => (
                <option key={emp.codigo_empresa} value={emp.codigo_empresa}>
                  {emp.codigo_empresa} - {emp.razon_social}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={guardando || cargando}
            className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#650910]"
          >
            Vincular usuario y empresa
          </button>
        </div>
      </form>

      {/* Tabla de asignaciones */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-800 mb-3">
          Asignaciones registradas
        </h4>
        {cargando ? (
          <p className="text-xs text-slate-500">Cargando asignaciones…</p>
        ) : asignaciones.length === 0 ? (
          <p className="text-xs text-slate-500">
            No hay asignaciones registradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Usuario
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Empresa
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
                {asignaciones.map((asig) => (
                  <tr
                    key={`${asig.codigo_usuario}-${asig.codigo_empresa}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-3 py-2 font-mono font-medium text-slate-900">
                      {asig.codigo_usuario}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {asig.codigo_empresa}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          asig.estado_registro === 'A'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {asig.estado_registro === 'A' ? 'Vigente' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => void cambiarEstado(asig)}
                        aria-label={`${asig.estado_registro === 'A' ? 'Revocar' : 'Reactivar'} acceso de ${asig.codigo_usuario} a ${asig.codigo_empresa}`}
                      >
                        {asig.estado_registro === 'A' ? 'Revocar' : 'Reactivar'}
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
