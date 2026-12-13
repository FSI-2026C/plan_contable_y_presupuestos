import React, { useEffect, useState } from 'react';
import {
  crearUsuarioAdmin,
  editarUsuarioAdmin,
  listarUsuariosAdmin,
  type UsuarioAdministrativo,
} from '../../api/administracion';
import type { RolUsuario } from '../../api/sesion';
import { useSesion } from '../../contexto/useSesion';

export function GestionUsuarios() {
  const { invalidarSesion, refrescarSesion } = useSesion();
  const [editando, establecerEditando] = useState<UsuarioAdministrativo | null>(
    null,
  );
  const [guardando, establecerGuardando] = useState(false);
  const [usuarios, establecerUsuarios] = useState<UsuarioAdministrativo[]>([]);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [codigoUsuario, establecerCodigoUsuario] = useState<string>('');
  const [nombreUsuario, establecerNombreUsuario] = useState<string>('');
  const [nombreCompleto, establecerNombreCompleto] = useState<string>('');
  const [correo, establecerCorreo] = useState<string>('');
  const [contrasena, establecerContrasena] = useState<string>('');
  const [rolUsuario, establecerRolUsuario] = useState<RolUsuario>('USR');
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [error, establecerError] = useState<string | null>(null);

  const cargarUsuarios = async () => {
    establecerCargando(true);

    try {
      const resultado = await listarUsuariosAdmin();

      if (resultado.exito) {
        establecerUsuarios(resultado.datos);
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
        const resultado = await listarUsuariosAdmin();

        if (montado) {
          if (resultado.exito) {
            establecerUsuarios(resultado.datos);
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
      nombre_usuario: nombreUsuario.trim(),
      nombre_completo: nombreCompleto.trim(),
      correo: correo.trim() || null,
      rol_usuario: rolUsuario,
      estado_registro: editando?.estado_registro ?? 'A',
    };
    const res = editando
      ? await editarUsuarioAdmin(editando.codigo_usuario, {
          ...datos,
          ...(contrasena ? { contrasena } : {}),
        })
      : await crearUsuarioAdmin({
          ...datos,
          codigo_usuario: codigoUsuario.trim(),
          contrasena,
        });
    establecerGuardando(false);

    if (res.exito) {
      establecerMensaje(
        editando ? 'Usuario actualizado.' : 'Usuario registrado exitosamente.',
      );
      establecerEditando(null);
      establecerCodigoUsuario('');
      establecerNombreUsuario('');
      establecerNombreCompleto('');
      establecerCorreo('');
      establecerContrasena('');
      establecerRolUsuario('USR');
      await cargarUsuarios();
      await refrescarSesion();
    } else {
      if (res.sesionVencida) {
        invalidarSesion();
      }

      establecerError(res.mensaje);
    }
  };

  const editar = (usuario: UsuarioAdministrativo) => {
    establecerEditando(usuario);
    establecerCodigoUsuario(usuario.codigo_usuario);
    establecerNombreUsuario(usuario.nombre_usuario);
    establecerNombreCompleto(usuario.nombre_completo);
    establecerCorreo(usuario.correo ?? '');
    establecerContrasena('');
    establecerRolUsuario(usuario.rol_usuario);
    establecerMensaje(null);
    establecerError(null);
  };

  const cambiarEstado = async (usuario: UsuarioAdministrativo) => {
    const estado = usuario.estado_registro === 'A' ? 'I' : 'A';

    if (
      !window.confirm(
        `¿${estado === 'I' ? 'Desactivar' : 'Activar'} al usuario ${usuario.codigo_usuario}?`,
      )
    ) {
      return;
    }

    establecerGuardando(true);
    establecerError(null);
    establecerMensaje(null);
    const resultado = await editarUsuarioAdmin(usuario.codigo_usuario, {
      rol_usuario: usuario.rol_usuario,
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
    establecerContrasena('');
    establecerCodigoUsuario('');
    establecerNombreUsuario('');
    establecerNombreCompleto('');
    establecerCorreo('');
    establecerRolUsuario('USR');
    establecerMensaje('Estado del usuario actualizado.');
    await refrescarSesion();
    await cargarUsuarios();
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
          {editando ? 'Editar usuario' : 'Registrar nuevo usuario'}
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
              disabled={!!editando || guardando}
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
          <div>
            <label
              htmlFor="nombre-completo-adm"
              className="block text-xs font-medium text-slate-700"
            >
              Nombre completo
            </label>
            <input
              id="nombre-completo-adm"
              type="text"
              required
              placeholder="Carlos Contador"
              value={nombreCompleto}
              onChange={(e) => establecerNombreCompleto(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="correo-usuario-adm"
              className="block text-xs font-medium text-slate-700"
            >
              Correo electrónico (opcional)
            </label>
            <input
              id="correo-usuario-adm"
              type="email"
              placeholder="carlos@empresa.pe"
              value={correo}
              onChange={(e) => establecerCorreo(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="contrasena-usuario-adm"
              className="block text-xs font-medium text-slate-700"
            >
              Contraseña
            </label>
            <input
              id="contrasena-usuario-adm"
              type="password"
              required={!editando}
              autoComplete="new-password"
              placeholder={editando ? 'Dejar vacío para conservarla' : ''}
              value={contrasena}
              onChange={(e) => establecerContrasena(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none"
            />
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
                ? 'Guardar usuario'
                : 'Registrar usuario'}
          </button>
          {editando && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => {
                establecerEditando(null);
                establecerCodigoUsuario('');
                establecerNombreUsuario('');
                establecerNombreCompleto('');
                establecerCorreo('');
                establecerContrasena('');
                establecerRolUsuario('USR');
              }}
            >
              Cancelar edición
            </button>
          )}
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
                    Usuario
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Nombre completo
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Rol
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
                {usuarios.map((usr) => (
                  <tr key={usr.codigo_usuario} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-medium text-slate-900">
                      {usr.codigo_usuario}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {usr.nombre_usuario}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {usr.nombre_completo}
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
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          usr.estado_registro === 'A'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {usr.estado_registro === 'A' ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-3 py-2 space-x-3">
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => editar(usr)}
                        aria-label={`Editar usuario ${usr.codigo_usuario}`}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => void cambiarEstado(usr)}
                        aria-label={`${usr.estado_registro === 'A' ? 'Desactivar' : 'Activar'} usuario ${usr.codigo_usuario}`}
                      >
                        {usr.estado_registro === 'A' ? 'Desactivar' : 'Activar'}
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
