import { useState } from 'react';
import type { Presupuesto } from '../api/presupuestos';

export interface DetallePresupuestoProps {
  presupuesto: Presupuesto;
  cargando: boolean;
  procesandoTransicion?: boolean;
  onCerrar: () => void;
  onAprobar?: () => Promise<boolean>;
  onAnular?: (motivo: string) => Promise<boolean>;
}

const etiquetasEstado: Record<string, string> = {
  BOR: 'BOR · Borrador',
  APR: 'APR · Aprobado',
  ANU: 'ANU · Anulado',
};

const resumenBorrador = {
  titulo: 'Borrador editable',
  descripcion:
    'Admite alta y modificación de techos por centro y distribución mensual. Al aprobarlo quedará protegido en solo lectura.',
  clases: 'border-amber-200 border-l-amber-600 bg-amber-50/70 text-amber-950',
};

const resumenEstado: Record<
  string,
  { titulo: string; descripcion: string; clases: string }
> = {
  BOR: resumenBorrador,
  APR: {
    titulo: 'Aprobado · Solo lectura',
    descripcion:
      'Presupuesto aprobado y bloqueado contra ediciones. Solo permite consulta o anulación con motivo obligatorio.',
    clases:
      'border-emerald-200 border-l-emerald-600 bg-emerald-50/70 text-emerald-950',
  },
  ANU: {
    titulo: 'Anulado · Solo lectura, histórico',
    descripcion:
      'Registro histórico en solo lectura. No admite modificaciones, aprobaciones ni nuevas anulaciones; el motivo queda conservado en auditoría.',
    clases: 'border-slate-200 border-l-slate-500 bg-slate-50 text-slate-800',
  },
};

export function DetallePresupuesto(props: DetallePresupuestoProps) {
  const clave = `${props.presupuesto.id_presupuesto}:${props.presupuesto.estado_presupuesto ?? 'BOR'}`;

  return <DetallePresupuestoContenido key={clave} {...props} />;
}

function DetallePresupuestoContenido({
  presupuesto,
  cargando,
  procesandoTransicion = false,
  onCerrar,
  onAprobar,
  onAnular,
}: DetallePresupuestoProps) {
  const [confirmacionActiva, setConfirmacionActiva] = useState<
    'APROBAR' | 'ANULAR' | null
  >(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState<string>('');
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);

  const estado = presupuesto.estado_presupuesto ?? 'BOR';
  const infoEstado = resumenEstado[estado] ?? resumenBorrador;

  const manejarConfirmarAprobacion = async () => {
    if (!onAprobar || procesandoTransicion) {
      return;
    }

    const ok = await onAprobar();

    if (ok) {
      setConfirmacionActiva(null);
    }
  };

  const manejarConfirmarAnulacion = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    if (!onAnular || procesandoTransicion) {
      return;
    }

    const motivoLimpio = motivoAnulacion.trim();

    if (!motivoLimpio) {
      setErrorMotivo('El motivo de anulación es obligatorio.');

      return;
    }

    setErrorMotivo(null);
    const ok = await onAnular(motivoLimpio);

    if (ok) {
      setConfirmacionActiva(null);
      setMotivoAnulacion('');
    }
  };

  return (
    <div className="rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3.5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
            Detalle del presupuesto
          </span>
          <h3 className="mt-0.5 text-base font-bold tracking-tight text-slate-900">
            {presupuesto.codigo_presupuesto}
            {presupuesto.nombre_presupuesto
              ? ` · ${presupuesto.nombre_presupuesto}`
              : ''}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          className="rounded-none border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
        >
          Cerrar
        </button>
      </div>

      {cargando ? (
        <p className="text-xs text-slate-500">Consultando detalle…</p>
      ) : (
        <div className="space-y-4">
          <dl className="grid gap-px border border-slate-200 bg-slate-200 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-white p-3.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                UUID del presupuesto
              </dt>
              <dd className="mt-1 break-all font-mono tabular-nums text-slate-800">
                {presupuesto.id_presupuesto}
              </dd>
            </div>
            <div className="bg-white p-3.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Contexto empresa / plan
              </dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-800">
                {presupuesto.codigo_empresa} · {presupuesto.codigo_plan}
              </dd>
            </div>
            <div className="bg-white p-3.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Año y versión
              </dt>
              <dd className="mt-1 font-mono tabular-nums font-semibold text-slate-900">
                {presupuesto.anio} · v{presupuesto.version ?? 1}
              </dd>
            </div>
            <div className="bg-white p-3.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Moneda y estado
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {presupuesto.codigo_moneda ?? 'PEN'}
                </span>
                <span
                  className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    estado === 'APR'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : estado === 'ANU'
                        ? 'border-slate-300 bg-slate-100 text-slate-600'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {etiquetasEstado[estado] ?? estado}
                </span>
              </dd>
            </div>
          </dl>

          <div
            className={`rounded-none border border-l-4 px-4 py-3 text-xs ${infoEstado.clases}`}
          >
            <p className="font-semibold">{infoEstado.titulo}</p>
            <p className="mt-0.5 leading-relaxed">{infoEstado.descripcion}</p>
          </div>

          {estado === 'BOR' && onAprobar && (
            <div className="border-t border-slate-200 pt-4">
              {confirmacionActiva !== 'APROBAR' ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={procesandoTransicion}
                    onClick={() => setConfirmacionActiva('APROBAR')}
                    className="rounded-none bg-emerald-700 px-4 py-2 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Aprobar presupuesto
                  </button>
                </div>
              ) : (
                <div
                  role="region"
                  aria-label="Confirmación de aprobación"
                  className="rounded-none border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/60 p-4 space-y-3 text-xs text-slate-800"
                >
                  <div>
                    <p className="font-bold text-emerald-950">
                      Confirmar aprobación de {presupuesto.codigo_presupuesto}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      Al aprobar este presupuesto se bloqueará toda edición de
                      techos y distribución mensual. Además, solo puede existir
                      un presupuesto aprobado (APR) por plan y año fiscal (
                      {presupuesto.anio}).
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2 border-t border-emerald-200/70 pt-3">
                    <button
                      type="button"
                      disabled={procesandoTransicion}
                      onClick={() => setConfirmacionActiva(null)}
                      className="rounded-none border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={procesandoTransicion}
                      onClick={() => void manejarConfirmarAprobacion()}
                      className="rounded-none bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {procesandoTransicion
                        ? 'Aprobando…'
                        : 'Confirmar aprobación'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {estado === 'APR' && onAnular && (
            <div className="border-t border-slate-200 pt-4">
              {confirmacionActiva !== 'ANULAR' ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={procesandoTransicion}
                    onClick={() => {
                      setConfirmacionActiva('ANULAR');
                      setErrorMotivo(null);
                    }}
                    className="rounded-none border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold tracking-wide text-red-800 transition-colors hover:border-red-400 hover:bg-red-100 disabled:opacity-50"
                  >
                    Anular presupuesto
                  </button>
                </div>
              ) : (
                <form
                  noValidate
                  aria-label="Confirmación de anulación"
                  onSubmit={(e) => void manejarConfirmarAnulacion(e)}
                  className="rounded-none border border-red-200 border-l-4 border-l-red-700 bg-red-50/60 p-4 space-y-3.5 text-xs text-slate-800"
                >
                  <div>
                    <p className="font-bold text-red-950">
                      Confirmar anulación de {presupuesto.codigo_presupuesto}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      El presupuesto pasará a estado anulado (ANU) como registro
                      histórico en solo lectura y conservará el motivo de
                      anulación en auditoría.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="motivo-anulacion-presupuesto"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700"
                    >
                      Motivo de anulación
                    </label>
                    <textarea
                      id="motivo-anulacion-presupuesto"
                      rows={3}
                      required
                      disabled={procesandoTransicion}
                      value={motivoAnulacion}
                      onChange={(e) => {
                        setMotivoAnulacion(e.target.value);

                        if (errorMotivo) {
                          setErrorMotivo(null);
                        }
                      }}
                      placeholder="Indique la razón de la anulación (ej. corrección de techos aprobados)."
                      className="mt-1.5 w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
                    />
                    {errorMotivo && (
                      <p
                        role="alert"
                        className="mt-1.5 rounded-none border border-red-200 border-l-4 border-l-red-700 bg-white px-3 py-1.5 text-xs font-medium text-red-800"
                      >
                        {errorMotivo}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 border-t border-red-200/70 pt-3">
                    <button
                      type="button"
                      disabled={procesandoTransicion}
                      onClick={() => {
                        setConfirmacionActiva(null);
                        setMotivoAnulacion('');
                        setErrorMotivo(null);
                      }}
                      className="rounded-none border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={procesandoTransicion}
                      className="rounded-none bg-red-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-50"
                    >
                      {procesandoTransicion
                        ? 'Anulando…'
                        : 'Confirmar anulación'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
