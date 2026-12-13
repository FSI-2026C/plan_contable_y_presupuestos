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
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Detalle de cuenta contable
          </span>
          <h3 className="text-base font-bold text-slate-900">
            {cuenta.codigo_cuenta} · {cuenta.nombre_cuenta}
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
        <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="font-medium text-slate-500">UUID de cuenta</dt>
            <dd className="mt-0.5 break-all font-mono text-slate-800">
              {cuenta.id_cuenta}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Código de cuenta</dt>
            <dd className="mt-0.5 font-mono font-semibold text-slate-900">
              {cuenta.codigo_cuenta}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Base PCGE</dt>
            <dd className="mt-0.5 text-slate-800">
              <span className="font-mono font-semibold">
                {cuenta.codigo_pcge}
              </span>{' '}
              · {cuenta.descripcion_pcge}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Cuenta padre</dt>
            <dd className="mt-0.5 font-mono text-slate-800">
              {cuenta.codigo_cuenta_padre ?? 'Sin cuenta padre'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Naturaleza</dt>
            <dd className="mt-0.5 text-slate-800">
              {cuenta.naturaleza === 'D' ? 'D · Deudora' : 'H · Acreedora'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Estado</dt>
            <dd className="mt-0.5">
              <span
                className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                  estaActiva
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {estaActiva ? 'Activa' : 'Inactiva'}
              </span>
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Clasificación</dt>
            <dd className="mt-0.5 text-slate-800">
              {cuenta.imputable ? 'Imputable' : 'Agrupadora'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Dimensiones</dt>
            <dd className="mt-0.5 text-slate-800">
              {cuenta.requiere_centro ? 'Requiere centro' : 'Sin centro'} ·{' '}
              {cuenta.presupuestable ? 'Presupuestable' : 'No presupuestable'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Vigencia</dt>
            <dd className="mt-0.5 font-mono text-slate-800">
              {cuenta.fecha_inicio}
              {cuenta.fecha_fin ? ` → ${cuenta.fecha_fin}` : ' → Vigente'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
