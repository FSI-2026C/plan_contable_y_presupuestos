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
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center space-x-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7d0b14] text-sm font-bold text-white">
            ERP
          </span>
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Portal Común ERP
            </h1>
            <p className="text-xs text-slate-500">Grupo 01C · Módulo I</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {empresas.length > 1 && (
            <div className="flex items-center space-x-2">
              <label
                htmlFor="selector-empresa-barra"
                className="text-xs font-medium text-slate-600"
              >
                Empresa:
              </label>
              <select
                id="selector-empresa-barra"
                aria-label="Seleccionar empresa"
                value={empresaSeleccionada?.codigo_empresa ?? ''}
                onChange={(e) => seleccionarEmpresa(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 shadow-sm focus:border-[#7d0b14] focus:outline-none"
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
          )}

          <div className="flex items-center space-x-2 text-xs">
            <span className="font-medium text-slate-700">
              {usuario.nombre_usuario}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                esAdministrador
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {usuario.rol_usuario}
            </span>
          </div>

          <button
            type="button"
            disabled={cargando}
            onClick={() => void cerrarSesion()}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#7d0b14]"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </header>
  );
}
