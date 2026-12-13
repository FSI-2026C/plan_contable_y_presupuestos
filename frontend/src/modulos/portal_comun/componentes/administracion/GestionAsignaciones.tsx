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
        <h3 className="text-lg font-bold tracking-tight text-slate-900">
          Asignación de Empresas a Usuarios
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Control de acceso que define qué empresas puede consultar cada usuario
          en el ERP.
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

      {/* Formulario de asignación */}
      <form
        onSubmit={(e) => void manejarAsignacion(e)}
        className="space-y-5 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-6 shadow-xs"
      >
        <h4 className="border-b border-slate-100 pb-3 text-xs font-bold uppercase tracking-wider text-slate-800">
          Crear nueva asignación
        </h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="usuario-asignacion"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Usuario
            </label>
            <select
              id="usuario-asignacion"
              value={usuarioSeleccionado}
              onChange={(e) => establecerUsuarioSeleccionado(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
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
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Empresa a autorizar
            </label>
            <select
              id="empresa-asignacion"
              value={empresaSeleccionada}
              onChange={(e) => establecerEmpresaSeleccionada(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            >
              {empresas.map((emp) => (
                <option key={emp.codigo_empresa} value={emp.codigo_empresa}>
                  {emp.codigo_empresa} - {emp.razon_social}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={guardando || cargando}
            className="rounded-none bg-[#7d0b14] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5e080f] disabled:opacity-50"
          >
            Vincular usuario y empresa
          </button>
        </div>
      </form>

      {/* Tabla de asignaciones */}
      <div className="rounded-none border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Asignaciones registradas
          </h4>
        </div>
        {cargando ? (
          <p className="px-6 py-6 text-xs text-slate-500">
            Cargando asignaciones…
          </p>
        ) : asignaciones.length === 0 ? (
          <p className="px-6 py-6 text-xs text-slate-500">
            No hay asignaciones registradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="border-b-2 border-slate-300 bg-slate-100/90">
                <tr>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Usuario
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Empresa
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
                {asignaciones.map((asig) => (
                  <tr
                    key={`${asig.codigo_usuario}-${asig.codigo_empresa}`}
                    className="transition-colors hover:bg-[#7d0b14]/[0.03]"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {asig.codigo_usuario}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                      {asig.codigo_empresa}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          asig.estado_registro === 'A'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            asig.estado_registro === 'A'
                              ? 'bg-emerald-600'
                              : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {asig.estado_registro === 'A' ? 'Vigente' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => void cambiarEstado(asig)}
                        aria-label={`${asig.estado_registro === 'A' ? 'Revocar' : 'Reactivar'} acceso de ${asig.codigo_usuario} a ${asig.codigo_empresa}`}
                        className={`rounded-none border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 ${
                          asig.estado_registro === 'A'
                            ? 'border-red-200 bg-red-50/60 text-red-800 hover:border-red-300 hover:bg-red-100'
                            : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100'
                        }`}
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
