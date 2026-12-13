import { useSesion } from '../contexto/useSesion';

export function SelectorEmpresa() {
  const { empresas, seleccionarEmpresa, cerrarSesion, usuario } = useSesion();

  if (empresas.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <h2 className="text-lg font-semibold text-amber-900">
          Sin empresas autorizadas
        </h2>
        <p className="mt-2 text-sm text-amber-700">
          El usuario{' '}
          <span className="font-semibold">{usuario?.nombre_usuario}</span> no
          tiene empresas activas asignadas en el sistema común.
        </p>
        <p className="mt-1 text-xs text-amber-600">
          Solicite a un administrador que le asigne una empresa para acceder a
          los módulos.
        </p>
        <button
          type="button"
          onClick={() => void cerrarSesion()}
          className="mt-4 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
        >
          Cerrar sesión
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-900">
          Seleccione una empresa
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Elija la empresa autorizada sobre la cual desea gestionar o consultar
          información.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {empresas.map((empresa) => (
          <button
            key={empresa.codigo_empresa}
            type="button"
            onClick={() => seleccionarEmpresa(empresa.codigo_empresa)}
            className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#7d0b14] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#7d0b14]"
          >
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {empresa.codigo_empresa}
            </span>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {empresa.razon_social}
            </h3>
            <span className="mt-4 inline-flex items-center text-xs font-medium text-[#7d0b14]">
              Acceder a los módulos →
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
