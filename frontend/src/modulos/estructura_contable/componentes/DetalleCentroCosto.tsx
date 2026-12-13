import type { CentroCosto } from '../api/centrosCosto';

export interface DetalleCentroCostoProps {
  centro: CentroCosto;
  cargando: boolean;
  esAdministrador: boolean;
  confirmandoEstado: boolean;
  enviando: boolean;
  onSolicitarEdicion: () => void;
  onSolicitarCambioEstado: () => void;
  onConfirmarCambioEstado: () => Promise<void>;
  onCancelarCambioEstado: () => void;
  onCerrarDetalle: () => void;
}

export function DetalleCentroCosto({
  centro,
  cargando,
  esAdministrador,
  confirmandoEstado,
  enviando,
  onSolicitarEdicion,
  onSolicitarCambioEstado,
  onConfirmarCambioEstado,
  onCancelarCambioEstado,
  onCerrarDetalle,
}: DetalleCentroCostoProps) {
  const estaActivo = centro.estado_registro === 'A';

  return (
    <div className="space-y-4 rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
            Detalle del centro de costo
          </span>
          <h4 className="mt-1 text-base font-bold tracking-tight text-slate-900">
            {centro.codigo_centro} · {centro.nombre_centro}
          </h4>
        </div>
        <button
          type="button"
          onClick={onCerrarDetalle}
          className="rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50"
        >
          Cerrar
        </button>
      </div>

      {cargando ? (
        <p className="text-xs text-slate-500">Consultando detalle…</p>
      ) : (
        <dl className="grid gap-4 border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Código
            </dt>
            <dd className="mt-1 font-mono font-semibold tabular-nums text-slate-900">
              {centro.codigo_centro}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Centro padre
            </dt>
            <dd className="mt-1 font-mono tabular-nums text-slate-800">
              {centro.codigo_centro_padre ?? 'Sin padre'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Estado
            </dt>
            <dd className="mt-1">
              <span
                className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  estaActivo
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-600'
                }`}
              >
                {estaActivo ? 'Activo' : 'Inactivo'}
              </span>
            </dd>
          </div>
        </dl>
      )}

      {esAdministrador && !confirmandoEstado && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            disabled={enviando}
            onClick={onSolicitarEdicion}
            className="rounded-none border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
          >
            Editar centro
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={onSolicitarCambioEstado}
            className={`rounded-none px-4 py-2 text-xs font-semibold tracking-wide text-white disabled:opacity-50 ${
              estaActivo
                ? 'bg-amber-700 hover:bg-amber-800'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {estaActivo ? 'Inactivar centro' : 'Reactivar centro'}
          </button>
        </div>
      )}

      {esAdministrador && confirmandoEstado && (
        <div
          role="alertdialog"
          aria-label="Confirmar cambio de estado"
          className="space-y-3 rounded-none border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/90 p-4"
        >
          <p className="text-xs font-medium text-amber-900">
            {estaActivo
              ? `¿Confirmas inactivar el centro ${centro.codigo_centro}? Seguirá disponible para consulta histórica.`
              : `¿Confirmas reactivar el centro ${centro.codigo_centro}?`}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={enviando}
              onClick={onCancelarCambioEstado}
              className="rounded-none border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() => void onConfirmarCambioEstado()}
              className="rounded-none bg-[#7d0b14] px-4 py-2 text-xs font-semibold tracking-wide text-white hover:bg-[#5e080f] disabled:opacity-50"
            >
              {enviando
                ? 'Procesando…'
                : estaActivo
                  ? 'Confirmar inactivación'
                  : 'Confirmar reactivación'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
