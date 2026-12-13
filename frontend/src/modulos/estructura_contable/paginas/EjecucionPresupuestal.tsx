import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { listarCentrosCosto, type CentroCosto } from '../api/centrosCosto';
import { listarCuentasPlan, type CuentaConsulta } from '../api/cuentas';
import {
  consultarEjecucionMensual,
  type EjecucionMensual,
} from '../api/ejecucion';

export interface EjecucionPresupuestalProps {
  codigoEmpresa: string;
  razonSocial: string;
  idPlan: string;
  codigoPlan: string;
  onSesionExpirada?: () => void;
}

const MESES: ReadonlyArray<{ numero: number; nombre: string }> = [
  { numero: 1, nombre: 'Enero' },
  { numero: 2, nombre: 'Febrero' },
  { numero: 3, nombre: 'Marzo' },
  { numero: 4, nombre: 'Abril' },
  { numero: 5, nombre: 'Mayo' },
  { numero: 6, nombre: 'Junio' },
  { numero: 7, nombre: 'Julio' },
  { numero: 8, nombre: 'Agosto' },
  { numero: 9, nombre: 'Septiembre' },
  { numero: 10, nombre: 'Octubre' },
  { numero: 11, nombre: 'Noviembre' },
  { numero: 12, nombre: 'Diciembre' },
];

function nombreMes(mes: number): string {
  return MESES.find((item) => item.numero === mes)?.nombre ?? `Mes ${mes}`;
}

function formatearMonto(valor: string): string {
  const negativo = valor.startsWith('-');
  const limpio = negativo ? valor.slice(1) : valor;
  const [entero = '0', decimal = '00'] = limpio.split('.');
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return `${negativo ? '-' : ''}${conMiles}.${decimal.padEnd(2, '0').slice(0, 2)}`;
}

interface ResumenEstadoEjecucion {
  etiqueta: string;
  claseInsignia: string;
  claseBarra: string;
  porcentajeTexto: string;
  porcentajeAncho: number;
}

function calcularResumenEstado(
  resultado: EjecucionMensual,
): ResumenEstadoEjecucion {
  const presupuestado = Number(resultado.presupuestado);
  const ejecutado = Number(resultado.ejecutado);
  const diferencia = Number(resultado.diferencia);

  if (presupuestado === 0) {
    if (ejecutado > 0) {
      return {
        etiqueta: 'Sobreejecución sin presupuesto',
        claseInsignia: 'border-red-200 bg-red-50 text-red-800',
        claseBarra: 'bg-red-600',
        porcentajeTexto: 'Sin monto presupuestado',
        porcentajeAncho: 100,
      };
    }

    return {
      etiqueta: resultado.tiene_asignacion
        ? 'Presupuesto en cero'
        : 'Sin asignación mensual',
      claseInsignia: 'border-slate-200 bg-slate-100 text-slate-700',
      claseBarra: 'bg-slate-400',
      porcentajeTexto: 'Sin monto presupuestado',
      porcentajeAncho: 0,
    };
  }

  const porcentaje = (ejecutado / presupuestado) * 100;
  const porcentajeAncho = Math.max(0, Math.min(100, porcentaje));
  const porcentajeTexto = `${porcentaje.toFixed(1)}% ejecutado`;

  if (diferencia < 0) {
    return {
      etiqueta: 'Sobreejecución',
      claseInsignia: 'border-red-200 bg-red-50 text-red-800',
      claseBarra: 'bg-red-600',
      porcentajeTexto,
      porcentajeAncho: 100,
    };
  }

  if (diferencia === 0) {
    return {
      etiqueta: 'Ejecutado al límite',
      claseInsignia: 'border-amber-200 bg-amber-50 text-amber-800',
      claseBarra: 'bg-amber-500',
      porcentajeTexto,
      porcentajeAncho: 100,
    };
  }

  if (porcentaje >= 85) {
    return {
      etiqueta: 'Próximo al límite',
      claseInsignia: 'border-amber-200 bg-amber-50 text-amber-800',
      claseBarra: 'bg-amber-500',
      porcentajeTexto,
      porcentajeAncho,
    };
  }

  return {
    etiqueta: 'Saldo disponible',
    claseInsignia: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    claseBarra: 'bg-emerald-600',
    porcentajeTexto,
    porcentajeAncho,
  };
}

async function cargarCuentasPresupuestables(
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

    cuentas.push(
      ...resultado.pagina.resultados.filter((cuenta) => cuenta.presupuestable),
    );
    totalPaginas = resultado.pagina.total_paginas;
    pagina += 1;
  } while (pagina <= totalPaginas);

  return { exito: true, cuentas };
}

export function EjecucionPresupuestal(props: EjecucionPresupuestalProps) {
  return (
    <ContenidoEjecucionPresupuestal
      key={`${props.codigoEmpresa}:${props.idPlan}`}
      {...props}
    />
  );
}

function ContenidoEjecucionPresupuestal({
  codigoEmpresa,
  razonSocial,
  idPlan,
  codigoPlan,
  onSesionExpirada,
}: EjecucionPresupuestalProps) {
  const [cuentas, setCuentas] = useState<CuentaConsulta[]>([]);
  const [centros, setCentros] = useState<CentroCosto[]>([]);
  const [cuentaId, setCuentaId] = useState('');
  const [codigoCentro, setCodigoCentro] = useState('');
  const [anio, setAnio] = useState('2026');
  const [mes, setMes] = useState(1);
  const [cargandoReferencias, setCargandoReferencias] = useState(true);
  const [consultando, setConsultando] = useState(false);
  const [resultado, setResultado] = useState<EjecucionMensual | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codigoError, setCodigoError] = useState<string | null>(null);
  const controladorConsulta = useRef<AbortController | null>(null);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarReferencias() {
      setCargandoReferencias(true);
      setError(null);
      setCodigoError(null);

      try {
        const [resultadoCuentas, resultadoCentros] = await Promise.all([
          cargarCuentasPresupuestables(
            codigoEmpresa,
            idPlan,
            controlador.signal,
          ),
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
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar referencias de ejecución:', err);
          setError(
            'No se pudieron cargar las cuentas presupuestables y centros de costo.',
          );
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoReferencias(false);
        }
      }
    }

    void cargarReferencias();

    return () => {
      controlador.abort();
      controladorConsulta.current?.abort();
    };
  }, [codigoEmpresa, idPlan, onSesionExpirada]);

  const centrosActivos = useMemo(
    () => centros.filter((centro) => centro.estado_registro === 'A'),
    [centros],
  );

  const resumenEstado = useMemo(
    () => (resultado ? calcularResumenEstado(resultado) : null),
    [resultado],
  );

  const manejarConsulta = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setCodigoError(null);

    const anioNumero = Number(anio);

    if (!cuentaId) {
      setError('Seleccione una cuenta presupuestable.');

      return;
    }

    if (!codigoCentro) {
      setError('Seleccione un centro de costo activo.');

      return;
    }

    if (
      !anio.trim() ||
      !Number.isInteger(anioNumero) ||
      anioNumero < 2000 ||
      anioNumero > 2100
    ) {
      setError('Ingrese un año válido entre 2000 y 2100.');

      return;
    }

    controladorConsulta.current?.abort();
    const controlador = new AbortController();
    controladorConsulta.current = controlador;
    setConsultando(true);

    try {
      const respuesta = await consultarEjecucionMensual(
        codigoEmpresa,
        idPlan,
        {
          id_cuenta: cuentaId,
          codigo_centro: codigoCentro,
          anio: anioNumero,
          mes,
        },
        controlador.signal,
      );

      if (controlador.signal.aborted) {
        return;
      }

      if (respuesta.exito) {
        setResultado(respuesta.datos);
      } else {
        setResultado(null);
        setError(respuesta.mensaje);
        setCodigoError(respuesta.codigo ?? null);

        if (respuesta.sesionExpirada) {
          onSesionExpirada?.();
        }
      }
    } catch (err) {
      if (!controlador.signal.aborted) {
        console.error('Error al consultar ejecución presupuestal:', err);
        setResultado(null);
        setError('Error de conexión al consultar la ejecución mensual.');
      }
    } finally {
      if (!controlador.signal.aborted) {
        setConsultando(false);
      }
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#7d0b14]">
          Ejecución · {codigoEmpresa} · {codigoPlan}
        </p>
        <h2 className="text-xl font-bold text-slate-900">
          Consulta mensual de ejecución presupuestal
        </h2>
        <p className="text-xs text-slate-500">
          Empresa activa: {razonSocial}. Compara el presupuesto aprobado (APR)
          frente a los asientos contabilizados del periodo en PEN.
        </p>
      </div>

      <form
        onSubmit={(event) => void manejarConsulta(event)}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="space-y-1 text-xs font-medium text-slate-700 lg:col-span-2">
          <span>Cuenta presupuestable</span>
          <select
            aria-label="Cuenta presupuestable"
            value={cuentaId}
            onChange={(event) => {
              setCuentaId(event.target.value);
              setError(null);
              setCodigoError(null);
            }}
            disabled={
              cargandoReferencias || cuentas.length === 0 || consultando
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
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

        <label className="space-y-1 text-xs font-medium text-slate-700">
          <span>Centro de costo</span>
          <select
            aria-label="Centro de costo"
            value={codigoCentro}
            onChange={(event) => {
              setCodigoCentro(event.target.value);
              setError(null);
              setCodigoError(null);
            }}
            disabled={
              cargandoReferencias || centrosActivos.length === 0 || consultando
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">
              {cargandoReferencias
                ? 'Cargando centros…'
                : 'Selecciona un centro'}
            </option>
            {centrosActivos.map((centro) => (
              <option key={centro.codigo_centro} value={centro.codigo_centro}>
                {centro.codigo_centro} · {centro.nombre_centro}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs font-medium text-slate-700">
          <span>Año</span>
          <input
            aria-label="Año"
            type="number"
            min={2000}
            max={2100}
            value={anio}
            onChange={(event) => {
              setAnio(event.target.value);
              setError(null);
              setCodigoError(null);
            }}
            disabled={consultando}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="space-y-1 text-xs font-medium text-slate-700">
          <span>Mes</span>
          <select
            aria-label="Mes"
            value={mes}
            onChange={(event) => {
              setMes(Number(event.target.value));
              setError(null);
              setCodigoError(null);
            }}
            disabled={consultando}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {MESES.map((item) => (
              <option key={item.numero} value={item.numero}>
                {item.numero} · {item.nombre}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end justify-end sm:col-span-2 lg:col-span-5">
          <button
            type="submit"
            disabled={
              cargandoReferencias || consultando || !cuentaId || !codigoCentro
            }
            className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white hover:bg-[#650910] disabled:opacity-50"
          >
            {consultando ? 'Consultando…' : 'Consultar ejecución'}
          </button>
        </div>
      </form>

      {!cargandoReferencias && cuentas.length === 0 && (
        <p role="status" className="text-xs text-slate-500">
          No hay cuentas activas y presupuestables en este plan.
        </p>
      )}

      {!cargandoReferencias && centrosActivos.length === 0 && (
        <p role="status" className="text-xs text-slate-500">
          No hay centros de costo activos para esta empresa.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className={`rounded-lg border p-4 text-xs ${
            codigoError === 'EJECUCION_NO_DISPONIBLE'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <p className="font-semibold">
            {codigoError === 'EJECUCION_NO_DISPONIBLE'
              ? 'Fuente de ejecución no disponible'
              : 'No se pudo completar la consulta'}
          </p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {resultado && resumenEstado && (
        <div className="space-y-4">
          <div
            role="note"
            className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900"
          >
            <span className="font-semibold">
              Origen: Datos de demostración precargados (
              <code className="font-mono">{resultado.fuente_ejecucion}</code>)
              {' · '}Consulta informativa
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Presupuesto aprobado{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {resultado.codigo_presupuesto}
                  </span>{' '}
                  · {nombreMes(resultado.mes)} {resultado.anio} · Moneda{' '}
                  {resultado.codigo_moneda} ({resultado.simbolo_moneda})
                </p>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  <span className="font-mono">{resultado.codigo_cuenta}</span> ·{' '}
                  {resultado.nombre_cuenta}
                </h3>
                <p className="text-xs text-slate-600">
                  Centro de costo:{' '}
                  <span className="font-mono font-semibold">
                    {resultado.codigo_centro}
                  </span>{' '}
                  · {resultado.nombre_centro}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${resumenEstado.claseInsignia}`}
                >
                  {resumenEstado.etiqueta}
                </span>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600">
                  Presupuestado ({resultado.simbolo_moneda})
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {resultado.simbolo_moneda}{' '}
                  {formatearMonto(resultado.presupuestado)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {resultado.tiene_asignacion
                    ? 'Asignación mensual registrada'
                    : 'Sin asignación mensual registrada'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600">
                  Ejecutado ({resultado.simbolo_moneda})
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {resultado.simbolo_moneda}{' '}
                  {formatearMonto(resultado.ejecutado)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {resultado.cantidad_movimientos === 0
                    ? '0 movimientos contabilizados (cero confirmado)'
                    : resultado.cantidad_movimientos === 1
                      ? '1 movimiento contabilizado'
                      : `${resultado.cantidad_movimientos} movimientos contabilizados`}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600">
                  Diferencia ({resultado.simbolo_moneda})
                </p>
                <p
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    resultado.diferencia.startsWith('-')
                      ? 'text-red-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {resultado.simbolo_moneda}{' '}
                  {formatearMonto(resultado.diferencia)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Presupuestado menos ejecutado neto
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Nivel de ejecución del periodo</span>
                <span className="font-semibold text-slate-800">
                  {resumenEstado.porcentajeTexto}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${resumenEstado.claseBarra}`}
                  style={{ width: `${resumenEstado.porcentajeAncho}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
