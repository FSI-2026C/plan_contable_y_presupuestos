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
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Detalle del centro de costo
          </span>
          <h4 className="text-base font-bold text-slate-900">
            {centro.codigo_centro} · {centro.nombre_centro}
          </h4>
        </div>
        <button
          type="button"
          onClick={onCerrarDetalle}
          className="text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          Cerrar
        </button>
      </div>

      {cargando ? (
        <p className="text-xs text-slate-500">Consultando detalle…</p>
      ) : (
        <dl className="grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="font-medium text-slate-500">Código</dt>
            <dd className="mt-0.5 font-mono font-semibold text-slate-900">
              {centro.codigo_centro}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Centro padre</dt>
            <dd className="mt-0.5 font-mono text-slate-800">
              {centro.codigo_centro_padre ?? 'Sin padre'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Estado</dt>
            <dd className="mt-0.5">
              <span
                className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                  estaActivo
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {estaActivo ? 'Activo' : 'Inactivo'}
              </span>
            </dd>
          </div>
        </dl>
      )}

      {esAdministrador && !confirmandoEstado && (
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={enviando}
            onClick={onSolicitarEdicion}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Editar centro
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={onSolicitarCambioEstado}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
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
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3"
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
              className="rounded-md border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() => void onConfirmarCambioEstado()}
              className="rounded-md bg-[#7d0b14] px-3 py-1 text-xs font-semibold text-white hover:bg-[#650910] disabled:opacity-50"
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
