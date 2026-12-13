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
        <h3 className="text-lg font-bold tracking-tight text-slate-900">
          Administración de Usuarios
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Control de usuarios y asignación de roles ADM y USR en el sistema.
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

      {/* Formulario de registro de usuario */}
      <form
        onSubmit={(e) => void manejarCreacion(e)}
        className="space-y-5 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-6 shadow-xs"
      >
        <h4 className="border-b border-slate-100 pb-3 text-xs font-bold uppercase tracking-wider text-slate-800">
          {editando ? 'Editar usuario' : 'Registrar nuevo usuario'}
        </h4>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="codigo-usuario"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 tabular-nums focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="nombre-usuario-adm"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
          <div>
            <label
              htmlFor="rol-usuario-adm"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Rol
            </label>
            <select
              id="rol-usuario-adm"
              value={rolUsuario}
              onChange={(e) =>
                establecerRolUsuario(e.target.value as RolUsuario)
              }
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            >
              <option value="USR">USR - Usuario Operativo</option>
              <option value="ADM">ADM - Administrador</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="nombre-completo-adm"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
          <div>
            <label
              htmlFor="correo-usuario-adm"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Correo electrónico (opcional)
            </label>
            <input
              id="correo-usuario-adm"
              type="email"
              placeholder="carlos@empresa.pe"
              value={correo}
              onChange={(e) => establecerCorreo(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
          <div>
            <label
              htmlFor="contrasena-usuario-adm"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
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
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14]"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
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
                ? 'Guardar usuario'
                : 'Registrar usuario'}
          </button>
        </div>
      </form>

      {/* Tabla de usuarios */}
      <div className="rounded-none border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Usuarios registrados
          </h4>
        </div>
        {cargando ? (
          <p className="px-6 py-6 text-xs text-slate-500">Cargando usuarios…</p>
        ) : usuarios.length === 0 ? (
          <p className="px-6 py-6 text-xs text-slate-500">
            No hay usuarios registrados.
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
                    Usuario
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Nombre completo
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Rol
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
                {usuarios.map((usr) => (
                  <tr
                    key={usr.codigo_usuario}
                    className="transition-colors hover:bg-[#7d0b14]/[0.03]"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {usr.codigo_usuario}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {usr.nombre_usuario}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {usr.nombre_completo}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-none border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                          usr.rol_usuario === 'ADM'
                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                            : 'border-slate-300 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {usr.rol_usuario}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          usr.estado_registro === 'A'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            usr.estado_registro === 'A'
                              ? 'bg-emerald-600'
                              : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {usr.estado_registro === 'A' ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() => editar(usr)}
                          aria-label={`Editar usuario ${usr.codigo_usuario}`}
                          className="rounded-none border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7d0b14] hover:text-[#7d0b14] disabled:opacity-50"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() => void cambiarEstado(usr)}
                          aria-label={`${usr.estado_registro === 'A' ? 'Desactivar' : 'Activar'} usuario ${usr.codigo_usuario}`}
                          className={`rounded-none border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 ${
                            usr.estado_registro === 'A'
                              ? 'border-red-200 bg-red-50/60 text-red-800 hover:border-red-300 hover:bg-red-100'
                              : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100'
                          }`}
                        >
                          {usr.estado_registro === 'A'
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
