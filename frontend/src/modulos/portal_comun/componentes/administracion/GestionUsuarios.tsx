import React, { useEffect, useState } from 'react';
import {
  crearUsuarioAdmin,
  listarUsuariosAdmin,
} from '../../api/administracion';
import type { RolUsuario, Usuario } from '../../api/sesion';

export function GestionUsuarios() {
  const [usuarios, establecerUsuarios] = useState<
    (Usuario & { activo: boolean })[]
  >([]);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [codigoUsuario, establecerCodigoUsuario] = useState<string>('');
  const [nombreUsuario, establecerNombreUsuario] = useState<string>('');
  const [rolUsuario, establecerRolUsuario] = useState<RolUsuario>('USR');
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [error, establecerError] = useState<string | null>(null);

  const cargarUsuarios = async () => {
    establecerCargando(true);

    try {
      const lista = await listarUsuariosAdmin();

      establecerUsuarios(lista);
    } finally {
      establecerCargando(false);
    }
  };

  useEffect(() => {
    let montado = true;

    async function inicializar() {
      try {
        const lista = await listarUsuariosAdmin();

        if (montado) {
          establecerUsuarios(lista);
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

    const res = await crearUsuarioAdmin({
      codigo_usuario: codigoUsuario.trim(),
      nombre_usuario: nombreUsuario.trim(),
      rol_usuario: rolUsuario,
      activo: true,
    });

    if (res.exito) {
      establecerMensaje('Usuario registrado exitosamente.');
      establecerCodigoUsuario('');
      establecerNombreUsuario('');
      establecerRolUsuario('USR');
      await cargarUsuarios();
    } else {
      establecerError(res.mensaje ?? 'Error al registrar el usuario.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h3 className="text-lg font-bold text-slate-900">
          Administración de Usuarios
        </h3>
        <p className="text-xs text-slate-500">
          Control de usuarios y asignación de roles ADM y USR en el sistema.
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

      {/* Formulario de registro de usuario */}
      <form
        onSubmit={(e) => void manejarCreacion(e)}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h4 className="text-sm font-semibold text-slate-800">
          Registrar nuevo usuario
        </h4>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="codigo-usuario"
              className="block text-xs font-medium text-slate-700"
            >
              Código de usuario
            </label>
            <input
              id="codigo-usuario"
              type="text"
              required
              placeholder="USR-CONTADOR"
              value={codigoUsuario}
              onChange={(e) => establecerCodigoUsuario(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="nombre-usuario-adm"
              className="block text-xs font-medium text-slate-700"
            >
              Nombre de usuario (login)
            </label>
            <input
              id="nombre-usuario-adm"
              type="text"
              required
              placeholder="carlos_contador"
              value={nombreUsuario}
              onChange={(e) => establecerNombreUsuario(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="rol-usuario-adm"
              className="block text-xs font-medium text-slate-700"
            >
              Rol
            </label>
            <select
              id="rol-usuario-adm"
              value={rolUsuario}
              onChange={(e) =>
                establecerRolUsuario(e.target.value as RolUsuario)
              }
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="USR">USR - Usuario Operativo</option>
              <option value="ADM">ADM - Administrador</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#650910]"
          >
            Registrar usuario
          </button>
        </div>
      </form>

      {/* Tabla de usuarios */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-800 mb-3">
          Usuarios registrados
        </h4>
        {cargando ? (
          <p className="text-xs text-slate-500">Cargando usuarios…</p>
        ) : usuarios.length === 0 ? (
          <p className="text-xs text-slate-500">No hay usuarios registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Código
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Nombre
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Rol
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {usuarios.map((usr) => (
                  <tr key={usr.codigo_usuario} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-medium text-slate-900">
                      {usr.codigo_usuario}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {usr.nombre_usuario}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          usr.rol_usuario === 'ADM'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {usr.rol_usuario}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {usr.activo ? 'Activo' : 'Inactivo'}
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
