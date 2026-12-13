import { useSesion } from '../contexto/useSesion';

export function SelectorEmpresa() {
  const { empresas, seleccionarEmpresa, cerrarSesion, usuario } = useSesion();

  if (empresas.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-none border border-amber-200 border-l-4 border-l-amber-600 bg-white p-7 shadow-xs">
        <h2 className="text-base font-bold tracking-tight text-amber-950">
          Sin empresas autorizadas
        </h2>
        <p className="mt-2 text-sm text-slate-700">
          El usuario{' '}
          <span className="font-semibold text-slate-900">
            {usuario?.nombre_usuario}
          </span>{' '}
          no tiene empresas activas asignadas en el sistema común.
        </p>
        <p className="mt-1.5 text-xs text-slate-500">
          Solicite a un administrador que le asigne una empresa para acceder a
          los módulos.
        </p>
        <div className="mt-5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="rounded-none border border-amber-400 bg-amber-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-900 hover:bg-amber-100"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-6 shadow-xs">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Seleccione una empresa
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Elija la empresa autorizada sobre la cual desea gestionar o consultar
          información.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {empresas.map((empresa) => (
          <button
            key={empresa.codigo_empresa}
            type="button"
            onClick={() => seleccionarEmpresa(empresa.codigo_empresa)}
            className="group flex flex-col items-start rounded-none border border-slate-200 border-t-[3px] border-t-[#7d0b14] bg-white p-6 text-left shadow-xs transition hover:border-slate-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#7d0b14]"
          >
            <span className="rounded-none border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-slate-700 tabular-nums">
              {empresa.codigo_empresa}
            </span>
            <h3 className="mt-3.5 text-base font-bold tracking-tight text-slate-900 transition-colors group-hover:text-[#7d0b14]">
              {empresa.razon_social}
            </h3>
            <span className="mt-5 inline-flex w-full items-center border-t border-slate-100 pt-3 text-xs font-semibold text-[#7d0b14]">
              Acceder a los módulos →
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
