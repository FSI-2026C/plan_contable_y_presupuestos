import React, { useState } from 'react';
import { useSesion } from '../contexto/useSesion';

export function InicioSesion() {
  const { iniciarSesion, cargando, error } = useSesion();
  const [nombreUsuario, establecerNombreUsuario] = useState('');
  const [contrasena, establecerContrasena] = useState('');
  const [errorLocal, establecerErrorLocal] = useState<string | null>(null);

  const manejarEnvio = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    establecerErrorLocal(null);

    if (!nombreUsuario.trim()) {
      establecerErrorLocal('Ingrese su nombre de usuario.');

      return;
    }

    if (!contrasena) {
      establecerErrorLocal('Ingrese su contraseña.');

      return;
    }

    const exito = await iniciarSesion({
      nombre_usuario: nombreUsuario.trim(),
      contrasena,
    });

    if (!exito) {
      // El error general se gestiona en el contexto
    }
  };

  const mensajeError = errorLocal || error;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#7d0b14] text-xl font-bold text-white shadow-sm">
            ERP
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Iniciar sesión
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Portal común de acceso empresarial · Módulo I
          </p>
        </div>

        {mensajeError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {mensajeError}
          </div>
        )}

        <form className="mt-8 space-y-5" onSubmit={(e) => void manejarEnvio(e)}>
          <div>
            <label
              htmlFor="nombre-usuario"
              className="block text-sm font-medium text-slate-700"
            >
              Nombre de usuario
            </label>
            <div className="mt-1">
              <input
                id="nombre-usuario"
                name="nombre_usuario"
                type="text"
                autoComplete="username"
                required
                disabled={cargando}
                value={nombreUsuario}
                onChange={(e) => establecerNombreUsuario(e.target.value)}
                className="block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder-slate-400 shadow-sm focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] sm:text-sm"
                placeholder="usuario"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contrasena"
              className="block text-sm font-medium text-slate-700"
            >
              Contraseña
            </label>
            <div className="mt-1">
              <input
                id="contrasena"
                name="contrasena"
                type="password"
                autoComplete="current-password"
                required
                disabled={cargando}
                value={contrasena}
                onChange={(e) => establecerContrasena(e.target.value)}
                className="block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder-slate-400 shadow-sm focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] sm:text-sm"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={cargando}
              className="flex w-full justify-center rounded-md border border-transparent bg-[#7d0b14] px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-[#650910] focus:outline-none focus:ring-2 focus:ring-[#7d0b14] focus:ring-offset-2 disabled:opacity-50"
            >
              {cargando ? 'Iniciando sesión…' : 'Acceder al portal'}
            </button>
          </div>
        </form>

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          <p className="font-semibold text-slate-700">Nota de acceso:</p>
          <p className="mt-0.5">
            Las sesiones utilizan autenticación segura mediante cookies de
            servidor y protección contra CSRF.
          </p>
        </div>
      </div>
    </div>
  );
}
