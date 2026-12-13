import { useEffect, useMemo, useState } from 'react';
import {
  consultarDimensionesCuenta,
  habilitarCentroCuenta,
  type DimensionesCuenta,
} from '../api/dimensiones';
import { listarCuentasPlan, type CuentaConsulta } from '../api/cuentas';
import { listarCentrosCosto, type CentroCosto } from '../api/centrosCosto';

export interface HabilitacionesCuentaCentroProps {
  codigoEmpresa: string;
  razonSocial: string;
  idPlan: string;
  codigoPlan: string;
  onSesionExpirada?: () => void;
}

function fechaLocalActual(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

async function cargarCuentasImputables(
  codigoEmpresa: string,
  idPlan: string,
  signal: AbortSignal,
): Promise<
  | { exito: true; cuentas: CuentaConsulta[] }
  | { exito: false; mensaje: string; sesionExpirada?: boolean }
> {
  const cuentas: CuentaConsulta[] = [];
  let pagina = 1;
  let totalPaginas = 1;

  do {
    const resultado = await listarCuentasPlan(
      codigoEmpresa,
      idPlan,
      {
        estado_registro: 'A',
        imputable: true,
        pagina,
        tamano_pagina: 100,
      },
      signal,
    );

    if (!resultado.exito) {
      return resultado;
    }

    cuentas.push(...resultado.pagina.resultados);
    totalPaginas = resultado.pagina.total_paginas;
    pagina += 1;
  } while (pagina <= totalPaginas);

  return { exito: true, cuentas };
}

export function HabilitacionesCuentaCentro(
  props: HabilitacionesCuentaCentroProps,
) {
  return (
    <ContenidoHabilitaciones
      key={`${props.codigoEmpresa}:${props.idPlan}`}
      {...props}
    />
  );
}

function ContenidoHabilitaciones({
  codigoEmpresa,
  razonSocial,
  idPlan,
  codigoPlan,
  onSesionExpirada,
}: HabilitacionesCuentaCentroProps) {
  const [cuentas, setCuentas] = useState<CuentaConsulta[]>([]);
  const [centros, setCentros] = useState<CentroCosto[]>([]);
  const [cuentaId, setCuentaId] = useState('');
  const [fechaOperacion, setFechaOperacion] = useState(fechaLocalActual);
  const [dimensiones, setDimensiones] = useState<DimensionesCuenta | null>(
    null,
  );
  const [cargandoReferencias, setCargandoReferencias] = useState(true);
  const [cargandoDimensiones, setCargandoDimensiones] = useState(false);
  const [enviandoCodigo, setEnviandoCodigo] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarReferencias() {
      setCargandoReferencias(true);
      setError(null);

      try {
        const [resultadoCuentas, resultadoCentros] = await Promise.all([
          cargarCuentasImputables(codigoEmpresa, idPlan, controlador.signal),
          listarCentrosCosto(codigoEmpresa, controlador.signal),
        ]);

        if (controlador.signal.aborted) {
          return;
        }

        if (!resultadoCuentas.exito) {
          setError(resultadoCuentas.mensaje);

          if (resultadoCuentas.sesionExpirada) {
            onSesionExpirada?.();
          }

          return;
        }

        if (!resultadoCentros.exito) {
          setError(resultadoCentros.mensaje);

          if (resultadoCentros.sesionExpirada) {
            onSesionExpirada?.();
          }

          return;
        }

        setCuentas(resultadoCuentas.cuentas);
        setCentros(resultadoCentros.datos);
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar referencias de dimensiones:', error);
          setError('No se pudieron cargar las cuentas y centros de costo.');
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoReferencias(false);
        }
      }
    }

    void cargarReferencias();

    return () => controlador.abort();
  }, [codigoEmpresa, idPlan, onSesionExpirada]);

  useEffect(() => {
    if (!cuentaId || !fechaOperacion) {
      return;
    }

    const controlador = new AbortController();
    async function cargarDimensiones() {
      setCargandoDimensiones(true);
      setError(null);
      setMensaje(null);

      try {
        const resultado = await consultarDimensionesCuenta(
          codigoEmpresa,
          idPlan,
          cuentaId,
          fechaOperacion,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (resultado.exito) {
          setDimensiones(resultado.dimensiones);

          return;
        }

        setDimensiones(null);

        setError(resultado.mensaje);

        if (resultado.sesionExpirada) {
          onSesionExpirada?.();
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error('Error al consultar dimensiones:', error);
          setDimensiones(null);
          setError('No se pudieron consultar las dimensiones de la cuenta.');
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoDimensiones(false);
        }
      }
    }

    void cargarDimensiones();

    return () => controlador.abort();
  }, [codigoEmpresa, idPlan, cuentaId, fechaOperacion, onSesionExpirada]);

  const centrosActivos = useMemo(
    () => centros.filter((centro) => centro.estado_registro === 'A'),
    [centros],
  );

  const habilitarCentro = async (codigoCentro: string) => {
    if (!cuentaId || !fechaOperacion || enviandoCodigo) {
      return;
    }

    setEnviandoCodigo(codigoCentro);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await habilitarCentroCuenta(
        codigoEmpresa,
        idPlan,
        cuentaId,
        {
          codigo_centro: codigoCentro,
          fecha_operacion: fechaOperacion,
        },
      );

      if (resultado.exito) {
        setDimensiones(resultado.dimensiones);
        setMensaje(`Centro ${codigoCentro} habilitado para la cuenta.`);
      } else {
        setError(resultado.mensaje);

        if (resultado.sesionExpirada) {
          onSesionExpirada?.();
        }
      }
    } catch (error) {
      console.error('Error al habilitar centro de costo:', error);
      setError('No se pudo habilitar el centro para la cuenta.');
    } finally {
      setEnviandoCodigo(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
          Dimensiones · {codigoEmpresa} · {codigoPlan}
        </p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
          Habilitación de centros por cuenta
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Empresa activa: {razonSocial}. Las dimensiones se consultan según la
          fecha de operación.
        </p>
      </div>

      {mensaje && (
        <p
          role="status"
          className="rounded-none border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/80 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {mensaje}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-none border border-red-200 border-l-4 border-l-red-600 bg-red-50/80 px-4 py-3 text-xs font-medium text-red-900"
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:grid-cols-2">
        <label className="block space-y-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          <span>Cuenta imputable</span>
          <select
            aria-label="Cuenta imputable"
            value={cuentaId}
            onChange={(event) => {
              setCuentaId(event.target.value);
              setDimensiones(null);
              setError(null);
              setMensaje(null);
            }}
            disabled={
              cargandoReferencias ||
              cuentas.length === 0 ||
              enviandoCodigo !== null
            }
            className="w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs font-normal tracking-normal text-slate-900 normal-case focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">
              {cargandoReferencias
                ? 'Cargando cuentas…'
                : 'Selecciona una cuenta'}
            </option>
            {cuentas.map((cuenta) => (
              <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                {cuenta.codigo_cuenta} · {cuenta.nombre_cuenta}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          <span>Fecha de operación</span>
          <input
            aria-label="Fecha de operación"
            type="date"
            value={fechaOperacion}
            onChange={(event) => {
              setFechaOperacion(event.target.value);
              setDimensiones(null);
              setError(null);
              setMensaje(null);
            }}
            disabled={enviandoCodigo !== null}
            className="w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-normal tracking-normal tabular-nums text-slate-900 normal-case focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </label>
      </div>

      {!cargandoReferencias && cuentas.length === 0 && (
        <p
          role="status"
          className="rounded-none border border-slate-200 border-l-4 border-l-slate-400 bg-slate-50 px-4 py-3 text-xs text-slate-600"
        >
          No hay cuentas activas e imputables en este plan.
        </p>
      )}

      {cuentaId && (
        <div className="space-y-4 rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-800">
              Centros habilitados para la fecha
            </h3>
          </div>
          {cargandoDimensiones ? (
            <p role="status" className="text-xs text-slate-500">
              Consultando dimensiones…
            </p>
          ) : dimensiones ? (
            <>
              <p className="border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                Cuenta{' '}
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {dimensiones.codigo_cuenta}
                </span>{' '}
                ·{' '}
                {dimensiones.requiere_centro
                  ? 'requiere centro'
                  : 'centro opcional'}
              </p>
              <ul className="divide-y divide-slate-200 border border-slate-200 bg-white">
                {centrosActivos.map((centro) => {
                  const habilitado = dimensiones.centros_habilitados.includes(
                    centro.codigo_centro,
                  );

                  return (
                    <li
                      key={centro.codigo_centro}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#7d0b14]/[0.03]"
                    >
                      <span className="text-xs text-slate-800">
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {centro.codigo_centro}
                        </span>{' '}
                        · {centro.nombre_centro}
                      </span>
                      {habilitado ? (
                        <span className="rounded-none border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                          Habilitado
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={enviandoCodigo !== null}
                          onClick={() =>
                            void habilitarCentro(centro.codigo_centro)
                          }
                          className="rounded-none bg-[#7d0b14] px-4 py-1.5 text-xs font-semibold tracking-wide text-white hover:bg-[#5e080f] disabled:opacity-50"
                        >
                          {enviandoCodigo === centro.codigo_centro
                            ? 'Habilitando…'
                            : 'Habilitar'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {centrosActivos.length === 0 && (
                <p className="border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
                  No hay centros activos para esta empresa.
                </p>
              )}
            </>
          ) : (
            !error && (
              <p className="border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
                Selecciona una fecha de operación válida para consultar las
                dimensiones.
              </p>
            )
          )}
        </div>
      )}
    </section>
  );
}
