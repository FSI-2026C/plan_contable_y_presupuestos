import { useEffect, useState } from 'react';
import {
  anularPresupuestoPlan,
  aprobarPresupuestoPlan,
  consultarPresupuestoPlan,
  crearPresupuestoPlan,
  listarPresupuestosPlan,
  type CrearPresupuestoInput,
  type EstadoPresupuesto,
  type FiltrosPresupuestos,
  type Presupuesto,
} from '../api/presupuestos';
import { DetallePresupuesto } from '../componentes/DetallePresupuesto';
import { EdicionMensualPresupuesto } from '../componentes/EdicionMensualPresupuesto';
import { FormularioPresupuesto } from '../componentes/FormularioPresupuesto';

type FiltroEstado = 'TODOS' | EstadoPresupuesto;

const etiquetasTablaEstado: Record<string, string> = {
  BOR: 'BOR · Editable',
  APR: 'APR · Solo lectura',
  ANU: 'ANU · Histórico',
};

export interface PresupuestosProps {
  codigoEmpresa: string;
  razonSocial: string;
  idPlan: string;
  codigoPlan: string;
  onSesionExpirada?: () => void;
}

function construirFiltros(
  anioFiltro: string,
  estadoFiltro: FiltroEstado,
): FiltrosPresupuestos {
  const filtros: FiltrosPresupuestos = {};
  const anioNumero = Number(anioFiltro);

  if (anioFiltro.trim() && Number.isInteger(anioNumero) && anioNumero >= 2000) {
    filtros.anio = anioNumero;
  }

  if (estadoFiltro !== 'TODOS') {
    filtros.estado_presupuesto = estadoFiltro;
  }

  return filtros;
}

export function Presupuestos({
  codigoEmpresa,
  razonSocial,
  idPlan,
  codigoPlan,
  onSesionExpirada,
}: PresupuestosProps) {
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [anioFiltro, setAnioFiltro] = useState<string>('');
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('TODOS');
  const [cargando, setCargando] = useState<boolean>(true);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [recarga, setRecarga] = useState<number>(0);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<Presupuesto | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState<boolean>(false);
  const [procesandoTransicion, setProcesandoTransicion] =
    useState<boolean>(false);
  const [mostrarEdicionMensual, setMostrarEdicionMensual] =
    useState<boolean>(false);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarPresupuestos() {
      setCargando(true);
      setError(null);

      try {
        const filtros = construirFiltros(anioFiltro, estadoFiltro);
        const resultado = await listarPresupuestosPlan(
          codigoEmpresa,
          idPlan,
          filtros,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (resultado.exito) {
          setPresupuestos(resultado.presupuestos);
        } else {
          if (resultado.sesionExpirada && onSesionExpirada) {
            onSesionExpirada();

            return;
          }

          setError(resultado.mensaje);
        }
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar presupuestos:', err);
          setError('Error de conexión al consultar los presupuestos.');
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargarPresupuestos();

    return () => controlador.abort();
  }, [
    codigoEmpresa,
    idPlan,
    anioFiltro,
    estadoFiltro,
    recarga,
    onSesionExpirada,
  ]);

  const manejarCreacion = async (
    datos: CrearPresupuestoInput,
  ): Promise<boolean> => {
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await crearPresupuestoPlan(
        codigoEmpresa,
        idPlan,
        datos,
      );

      if (resultado.exito) {
        setMensaje(
          `Presupuesto ${resultado.presupuesto.codigo_presupuesto} creado en estado BOR (v${resultado.presupuesto.version ?? 1}).`,
        );
        setSeleccionado(resultado.presupuesto);
        setRecarga((actual) => actual + 1);

        return true;
      }

      if (resultado.sesionExpirada && onSesionExpirada) {
        onSesionExpirada();

        return false;
      }

      setError(resultado.mensaje);

      return false;
    } finally {
      setEnviando(false);
    }
  };

  const seleccionarYConsultar = async (presupuesto: Presupuesto) => {
    setSeleccionado(presupuesto);
    setMostrarEdicionMensual(false);
    setCargandoDetalle(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await consultarPresupuestoPlan(
        codigoEmpresa,
        idPlan,
        presupuesto.id_presupuesto,
      );

      if (resultado.exito) {
        setSeleccionado(resultado.presupuesto);
      } else {
        if (resultado.sesionExpirada && onSesionExpirada) {
          onSesionExpirada();

          return;
        }

        setError(resultado.mensaje);
      }
    } finally {
      setCargandoDetalle(false);
    }
  };

  const manejarAprobacion = async (): Promise<boolean> => {
    if (!seleccionado) {
      return false;
    }

    setProcesandoTransicion(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await aprobarPresupuestoPlan(
        codigoEmpresa,
        idPlan,
        seleccionado.id_presupuesto,
      );

      if (resultado.exito) {
        setSeleccionado(resultado.presupuesto);
        setPresupuestos((actuales) =>
          actuales.map((item) =>
            item.id_presupuesto === resultado.presupuesto.id_presupuesto
              ? resultado.presupuesto
              : item,
          ),
        );
        setMensaje(
          `Presupuesto ${resultado.presupuesto.codigo_presupuesto} aprobado (APR). Quedó en solo lectura.`,
        );
        setRecarga((actual) => actual + 1);

        return true;
      }

      if (resultado.sesionExpirada && onSesionExpirada) {
        onSesionExpirada();

        return false;
      }

      setError(resultado.mensaje);

      return false;
    } finally {
      setProcesandoTransicion(false);
    }
  };

  const manejarAnulacion = async (motivo: string): Promise<boolean> => {
    if (!seleccionado) {
      return false;
    }

    setProcesandoTransicion(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await anularPresupuestoPlan(
        codigoEmpresa,
        idPlan,
        seleccionado.id_presupuesto,
        motivo,
      );

      if (resultado.exito) {
        setSeleccionado(resultado.presupuesto);
        setPresupuestos((actuales) =>
          actuales.map((item) =>
            item.id_presupuesto === resultado.presupuesto.id_presupuesto
              ? resultado.presupuesto
              : item,
          ),
        );
        setMensaje(
          `Presupuesto ${resultado.presupuesto.codigo_presupuesto} anulado (ANU). Se conserva como registro histórico en solo lectura.`,
        );
        setRecarga((actual) => actual + 1);

        return true;
      }

      if (resultado.sesionExpirada && onSesionExpirada) {
        onSesionExpirada();

        return false;
      }

      setError(resultado.mensaje);

      return false;
    } finally {
      setProcesandoTransicion(false);
    }
  };

  const seleccionadoEsBorrador =
    (seleccionado?.estado_presupuesto ?? 'BOR') === 'BOR';

  return (
    <section className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
          Presupuestos · {codigoEmpresa} · {codigoPlan}
        </p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
          Cabeceras de Presupuesto
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Empresa activa: {razonSocial}. Registro de borradores (BOR), consulta
          de versión, moneda y estado.
        </p>
      </div>

      {mensaje && (
        <div
          role="status"
          className="rounded-none border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/80 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {mensaje}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-none border border-red-200 border-l-4 border-l-red-700 bg-red-50/80 px-4 py-3 text-xs font-medium text-red-900"
        >
          {error}
        </div>
      )}

      <FormularioPresupuesto enviando={enviando} onCrear={manejarCreacion} />

      {seleccionado && (
        <div className="space-y-4">
          <DetallePresupuesto
            presupuesto={seleccionado}
            cargando={cargandoDetalle}
            procesandoTransicion={procesandoTransicion}
            onCerrar={() => {
              setSeleccionado(null);
              setMostrarEdicionMensual(false);
            }}
            onAprobar={manejarAprobacion}
            onAnular={manejarAnulacion}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMostrarEdicionMensual((actual) => !actual)}
              className="rounded-none border border-[#7d0b14] bg-white px-4 py-2 text-xs font-semibold tracking-wide text-[#7d0b14] transition-colors hover:bg-[#7d0b14] hover:text-white"
            >
              {mostrarEdicionMensual
                ? 'Ocultar techos y distribución mensual'
                : seleccionadoEsBorrador
                  ? 'Gestionar techos y distribución mensual'
                  : 'Ver techos y distribución mensual (solo lectura)'}
            </button>
          </div>
          {mostrarEdicionMensual && (
            <EdicionMensualPresupuesto
              codigoEmpresa={codigoEmpresa}
              idPlan={idPlan}
              presupuesto={seleccionado}
              onSesionExpirada={onSesionExpirada}
            />
          )}
        </div>
      )}

      <div className="rounded-none border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-bold tracking-tight text-slate-900">
            Presupuestos registrados ({presupuestos.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              aria-label="Filtrar presupuestos por año"
              placeholder="Año (ej. 2026)"
              min={2000}
              max={2100}
              value={anioFiltro}
              onChange={(e) => setAnioFiltro(e.target.value)}
              className="w-36 rounded-none border border-slate-300 bg-white px-3 py-1.5 font-mono tabular-nums text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#7d0b14] focus:outline-none"
            />
            <select
              aria-label="Filtrar presupuestos por estado"
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value as FiltroEstado)}
              className="rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="TODOS">Todos los estados</option>
              <option value="BOR">BOR · Borrador</option>
              <option value="APR">APR · Aprobado</option>
              <option value="ANU">ANU · Anulado</option>
            </select>
          </div>
        </div>

        {cargando ? (
          <p className="text-xs text-slate-500">Cargando presupuestos…</p>
        ) : presupuestos.length === 0 ? (
          <p className="text-xs text-slate-500">
            No hay presupuestos registrados para los filtros actuales.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-100/90 border-b-2 border-slate-300">
                <tr>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Código
                  </th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Nombre
                  </th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Año
                  </th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Versión
                  </th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Moneda
                  </th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Estado
                  </th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {presupuestos.map((pres) => {
                  const esSeleccionado =
                    seleccionado?.id_presupuesto === pres.id_presupuesto;
                  const estado = pres.estado_presupuesto ?? 'BOR';

                  return (
                    <tr
                      key={pres.id_presupuesto}
                      className={
                        esSeleccionado
                          ? 'bg-[#7d0b14]/[0.04]'
                          : 'transition-colors hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono tabular-nums font-semibold text-slate-900">
                        {pres.codigo_presupuesto}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {pres.nombre_presupuesto || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700">
                        {pres.anio}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700">
                        v{pres.version ?? 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700">
                        {pres.codigo_moneda ?? 'PEN'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            estado === 'APR'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : estado === 'ANU'
                                ? 'border-slate-300 bg-slate-100 text-slate-600'
                                : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {etiquetasTablaEstado[estado] ?? estado}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void seleccionarYConsultar(pres)}
                          className={`rounded-none px-2.5 py-1 text-xs font-semibold transition-colors ${
                            esSeleccionado
                              ? 'border border-[#7d0b14]/30 bg-[#7d0b14]/10 text-[#7d0b14]'
                              : 'border border-transparent text-[#7d0b14] hover:border-[#7d0b14]/30 hover:bg-[#7d0b14]/5'
                          }`}
                        >
                          {esSeleccionado ? 'Seleccionado' : 'Consultar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
