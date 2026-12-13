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
    <div className="flex min-h-screen items-center justify-center bg-grid-corporativa px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-none border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.08)]">
        <div className="border-b-2 border-b-[#b8892c] bg-[#7d0b14] px-8 py-7 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-none border border-[#b8892c]/70 bg-[#5e080f] font-mono text-sm font-bold tracking-widest text-white">
            ERP
          </span>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-white">
            Iniciar sesión
          </h2>
          <p className="mt-1 text-xs font-medium tracking-wide text-rose-100">
            Portal común de acceso empresarial · Módulo I
          </p>
        </div>

        <div className="space-y-6 px-8 py-7">
          {mensajeError && (
            <div
              role="alert"
              className="rounded-none border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              {mensajeError}
            </div>
          )}

          <form className="space-y-5" onSubmit={(e) => void manejarEnvio(e)}>
            <div>
              <label
                htmlFor="nombre-usuario"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
              >
                Nombre de usuario
              </label>
              <div className="mt-1.5">
                <input
                  id="nombre-usuario"
                  name="nombre_usuario"
                  type="text"
                  autoComplete="username"
                  required
                  disabled={cargando}
                  value={nombreUsuario}
                  onChange={(e) => establecerNombreUsuario(e.target.value)}
                  className="block w-full rounded-none border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
                  placeholder="usuario"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contrasena"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
              >
                Contraseña
              </label>
              <div className="mt-1.5">
                <input
                  id="contrasena"
                  name="contrasena"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={cargando}
                  value={contrasena}
                  onChange={(e) => establecerContrasena(e.target.value)}
                  className="block w-full rounded-none border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:border-[#7d0b14] focus:outline-none focus:ring-1 focus:ring-[#7d0b14] disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={cargando}
                className="flex w-full justify-center rounded-none border border-transparent bg-[#7d0b14] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5e080f] focus:outline-none focus:ring-2 focus:ring-[#7d0b14] focus:ring-offset-2 disabled:opacity-50"
              >
                {cargando ? 'Iniciando sesión…' : 'Acceder al portal'}
              </button>
            </div>
          </form>

          <div className="rounded-none border border-slate-200 border-l-2 border-l-slate-400 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">Nota de acceso:</p>
            <p className="mt-0.5 leading-relaxed">
              Las sesiones utilizan autenticación segura mediante cookies de
              servidor y protección contra CSRF.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
