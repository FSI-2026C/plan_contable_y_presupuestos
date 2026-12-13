import { useSesion } from '../contexto/useSesion';

export function BarraSuperior() {
  const {
    usuario,
    empresaSeleccionada,
    empresas,
    seleccionarEmpresa,
    cerrarSesion,
    cargando,
    error,
  } = useSesion();

  if (!usuario) {
    return null;
  }

  const esAdministrador = usuario.rol_usuario === 'ADM';

  return (
    <header className="border-t-[3px] border-t-[#7d0b14] border-b border-slate-200 bg-white shadow-xs">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#b8892c]/60 border-b-2 border-b-[#b8892c] bg-[#7d0b14] font-mono text-xs font-bold tracking-widest text-white">
            ERP
          </span>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 leading-tight">
              Portal Común ERP
            </h1>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Grupo 01C · Módulo I
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {empresas.length > 1 && (
            <>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="selector-empresa-barra"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                >
                  Empresa:
                </label>
                <select
                  id="selector-empresa-barra"
                  aria-label="Seleccionar empresa"
                  value={empresaSeleccionada?.codigo_empresa ?? ''}
                  onChange={(e) => seleccionarEmpresa(e.target.value)}
                  className="rounded-none border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#7d0b14] focus:outline-none"
                >
                  <option value="" disabled>
                    Seleccione empresa
                  </option>
                  {empresas.map((emp) => (
                    <option key={emp.codigo_empresa} value={emp.codigo_empresa}>
                      {emp.codigo_empresa} - {emp.razon_social}
                    </option>
                  ))}
                </select>
              </div>
              <span
                aria-hidden="true"
                className="hidden h-6 w-px bg-slate-200 sm:block"
              />
            </>
          )}

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              {usuario.nombre_usuario}
            </span>
            <span
              className={`rounded-none border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                esAdministrador
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-slate-100 text-slate-700'
              }`}
            >
              {usuario.rol_usuario}
            </span>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-6 w-px bg-slate-200 sm:block"
          />

          <button
            type="button"
            disabled={cargando}
            onClick={() => void cerrarSesion()}
            className="rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#7d0b14] hover:bg-[#7d0b14]/[0.04] hover:text-[#7d0b14] focus:outline-none focus:ring-2 focus:ring-[#7d0b14] disabled:opacity-50"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
      {error && (
        <div className="border-t border-red-200 bg-red-50">
          <p
            role="alert"
            className="mx-auto max-w-7xl border-l-4 border-l-red-600 px-4 py-2.5 text-xs font-medium text-red-800 sm:px-6"
          >
            {error}
          </p>
        </div>
      )}
    </header>
  );
}
