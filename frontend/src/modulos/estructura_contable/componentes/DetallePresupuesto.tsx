import type { Presupuesto } from '../api/presupuestos';

export interface DetallePresupuestoProps {
  presupuesto: Presupuesto;
  cargando: boolean;
  onCerrar: () => void;
}

const etiquetasEstado: Record<string, string> = {
  BOR: 'BOR · Borrador',
  APR: 'APR · Aprobado',
  ANU: 'ANU · Anulado',
};

export function DetallePresupuesto({
  presupuesto,
  cargando,
  onCerrar,
}: DetallePresupuestoProps) {
  const estado = presupuesto.estado_presupuesto ?? 'BOR';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Detalle del presupuesto
          </span>
          <h3 className="text-base font-bold text-slate-900">
            {presupuesto.codigo_presupuesto}
            {presupuesto.nombre_presupuesto
              ? ` · ${presupuesto.nombre_presupuesto}`
              : ''}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          className="text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          Cerrar
        </button>
      </div>

      {cargando ? (
        <p className="text-xs text-slate-500">Consultando detalle…</p>
      ) : (
        <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-medium text-slate-500">UUID del presupuesto</dt>
            <dd className="mt-0.5 break-all font-mono text-slate-800">
              {presupuesto.id_presupuesto}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">
              Contexto empresa / plan
            </dt>
            <dd className="mt-0.5 font-mono text-slate-800">
              {presupuesto.codigo_empresa} · {presupuesto.codigo_plan}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Año y versión</dt>
            <dd className="mt-0.5 font-mono font-semibold text-slate-900">
              {presupuesto.anio} · v{presupuesto.version ?? 1}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Moneda y estado</dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <span className="font-mono font-semibold text-slate-800">
                {presupuesto.codigo_moneda ?? 'PEN'}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  estado === 'APR'
                    ? 'bg-emerald-50 text-emerald-700'
                    : estado === 'ANU'
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-amber-50 text-amber-800'
                }`}
              >
                {etiquetasEstado[estado] ?? estado}
              </span>
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
