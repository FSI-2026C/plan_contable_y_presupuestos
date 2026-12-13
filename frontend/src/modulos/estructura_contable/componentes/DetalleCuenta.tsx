import type { CuentaConsulta } from '../api/cuentas';

export interface DetalleCuentaProps {
  cuenta: CuentaConsulta;
  cargando: boolean;
  onCerrar: () => void;
}

export function DetalleCuenta({
  cuenta,
  cargando,
  onCerrar,
}: DetalleCuentaProps) {
  const estaActiva = cuenta.estado_registro === 'A';

  return (
    <div className="space-y-4 rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
            Detalle de cuenta contable
          </span>
          <h3 className="mt-1 text-base font-bold tracking-tight text-slate-900">
            {cuenta.codigo_cuenta} · {cuenta.nombre_cuenta}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          className="rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50"
        >
          Cerrar
        </button>
      </div>

      {cargando ? (
        <p className="text-xs text-slate-500">Consultando detalle…</p>
      ) : (
        <dl className="grid gap-4 border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              UUID de cuenta
            </dt>
            <dd className="mt-1 break-all font-mono tabular-nums text-slate-800">
              {cuenta.id_cuenta}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Código de cuenta
            </dt>
            <dd className="mt-1 font-mono font-semibold tabular-nums text-slate-900">
              {cuenta.codigo_cuenta}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Base PCGE
            </dt>
            <dd className="mt-1 text-slate-800">
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {cuenta.codigo_pcge}
              </span>{' '}
              · {cuenta.descripcion_pcge}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Cuenta padre
            </dt>
            <dd className="mt-1 font-mono tabular-nums text-slate-800">
              {cuenta.codigo_cuenta_padre ?? 'Sin cuenta padre'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Naturaleza
            </dt>
            <dd className="mt-1 font-medium text-slate-800">
              {cuenta.naturaleza === 'D' ? 'D · Deudora' : 'H · Acreedora'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Estado
            </dt>
            <dd className="mt-1">
              <span
                className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  estaActiva
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-600'
                }`}
              >
                {estaActiva ? 'Activa' : 'Inactiva'}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Clasificación
            </dt>
            <dd className="mt-1">
              <span
                className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  cuenta.imputable
                    ? 'border-[#7d0b14]/30 bg-[#7d0b14]/[0.06] text-[#7d0b14]'
                    : 'border-slate-300 bg-slate-100 text-slate-600'
                }`}
              >
                {cuenta.imputable ? 'Imputable' : 'Agrupadora'}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Dimensiones
            </dt>
            <dd className="mt-1 text-slate-800">
              {cuenta.requiere_centro ? 'Requiere centro' : 'Sin centro'} ·{' '}
              {cuenta.presupuestable ? 'Presupuestable' : 'No presupuestable'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Vigencia
            </dt>
            <dd className="mt-1 font-mono tabular-nums text-slate-800">
              {cuenta.fecha_inicio}
              {cuenta.fecha_fin ? ` → ${cuenta.fecha_fin}` : ' → Vigente'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
