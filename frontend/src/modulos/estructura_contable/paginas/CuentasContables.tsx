import { useEffect, useState } from 'react';
import {
  consultarCuentaPlan,
  crearCuentaPlan,
  listarCatalogoPcge,
  listarCuentasPlan,
  modificarCuentaPlan,
  type CrearCuentaInput,
  type CuentaConsulta,
  type EditarCuentaInput,
  type FiltrosCuentas,
  type NodoPcge,
} from '../api/cuentas';
import { DetalleCuenta } from '../componentes/DetalleCuenta';
import { FormularioEdicionCuenta } from '../componentes/FormularioEdicionCuenta';
import { FormularioCuenta } from '../componentes/FormularioCuenta';

type FiltroEstado = 'TODOS' | 'A' | 'I';
type FiltroImputable = 'TODOS' | 'SI' | 'NO';

export interface CuentasContablesProps {
  codigoEmpresa: string;
  razonSocial: string;
  idPlan: string;
  codigoPlan: string;
  onSesionExpirada?: () => void;
}

function construirFiltrosApi(
  buscar: string,
  filtroEstado: FiltroEstado,
  filtroImputable: FiltroImputable,
  pagina: number,
  tamanoPagina: number,
): FiltrosCuentas {
  const filtros: FiltrosCuentas = {
    pagina,
    tamano_pagina: tamanoPagina,
  };

  if (buscar.trim()) {
    filtros.buscar = buscar.trim();
  }

  if (filtroEstado !== 'TODOS') {
    filtros.estado_registro = filtroEstado;
  }

  if (filtroImputable === 'SI') {
    filtros.imputable = true;
  } else if (filtroImputable === 'NO') {
    filtros.imputable = false;
  }

  return filtros;
}

export function CuentasContables(props: CuentasContablesProps) {
  return (
    <ContenidoCuentas
      key={`${props.codigoEmpresa}:${props.idPlan}`}
      {...props}
    />
  );
}

function ContenidoCuentas({
  codigoEmpresa,
  razonSocial,
  idPlan,
  codigoPlan,
  onSesionExpirada,
}: CuentasContablesProps) {
  const [cuentas, setCuentas] = useState<CuentaConsulta[]>([]);
  const [nodosPcge, setNodosPcge] = useState<NodoPcge[]>([]);
  const [cuentasPadre, setCuentasPadre] = useState<CuentaConsulta[]>([]);
  const [referenciasListas, setReferenciasListas] = useState(false);
  const [errorReferencias, setErrorReferencias] = useState<string | null>(null);
  const [total, setTotal] = useState<number>(0);
  const [pagina, setPagina] = useState<number>(1);
  const [totalPaginas, setTotalPaginas] = useState<number>(1);
  const [tamanoPagina, setTamanoPagina] = useState<number>(25);
  const [buscar, setBuscar] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('TODOS');
  const [filtroImputable, setFiltroImputable] =
    useState<FiltroImputable>('TODOS');
  const [cargando, setCargando] = useState<boolean>(true);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [recarga, setRecarga] = useState<number>(0);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cuentaSeleccionada, setCuentaSeleccionada] =
    useState<CuentaConsulta | null>(null);
  const [cuentaEnEdicion, setCuentaEnEdicion] = useState<CuentaConsulta | null>(
    null,
  );
  const [cargandoDetalle, setCargandoDetalle] = useState<boolean>(false);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarReferencias() {
      setReferenciasListas(false);
      setErrorReferencias(null);
      setCuentasPadre([]);
      setNodosPcge([]);

      try {
        const resPcge = await listarCatalogoPcge(controlador.signal);

        if (controlador.signal.aborted) {
          return;
        }

        if (!resPcge.exito) {
          setErrorReferencias(resPcge.mensaje);

          if (resPcge.sesionExpirada) {
            onSesionExpirada?.();
          }

          return;
        }

        const agrupadoras: CuentaConsulta[] = [];
        let paginaPadres = 1;
        let totalPaginasPadres = 1;
        do {
          const resultado = await listarCuentasPlan(
            codigoEmpresa,
            idPlan,
            {
              estado_registro: 'A',
              imputable: false,
              pagina: paginaPadres,
              tamano_pagina: 100,
            },
            controlador.signal,
          );

          if (controlador.signal.aborted) {
            return;
          }

          if (!resultado.exito) {
            setErrorReferencias(resultado.mensaje);

            if (resultado.sesionExpirada) {
              onSesionExpirada?.();
            }

            return;
          }

          agrupadoras.push(...resultado.pagina.resultados);
          totalPaginasPadres = resultado.pagina.total_paginas;
          paginaPadres += 1;
        } while (paginaPadres <= totalPaginasPadres);
        setNodosPcge(resPcge.nodos);
        setCuentasPadre(agrupadoras);
        setReferenciasListas(true);
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar referencias de alta:', err);
          setErrorReferencias(
            'No se pudieron cargar las referencias para crear cuentas.',
          );
        }
      }
    }

    void cargarReferencias();

    return () => controlador.abort();
  }, [codigoEmpresa, idPlan, recarga, onSesionExpirada]);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarCuentas() {
      setCargando(true);
      setError(null);

      try {
        const filtros = construirFiltrosApi(
          buscar,
          filtroEstado,
          filtroImputable,
          pagina,
          tamanoPagina,
        );
        const resultado = await listarCuentasPlan(
          codigoEmpresa,
          idPlan,
          filtros,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (resultado.exito) {
          setCuentas(resultado.pagina.resultados);
          setTotal(resultado.pagina.total);
          setTotalPaginas(resultado.pagina.total_paginas);
        } else {
          if (resultado.sesionExpirada && onSesionExpirada) {
            onSesionExpirada();

            return;
          }

          setError(resultado.mensaje);
        }
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar cuentas del plan:', err);
          setError('Error de conexión al consultar las cuentas.');
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargarCuentas();

    return () => controlador.abort();
  }, [
    codigoEmpresa,
    idPlan,
    buscar,
    filtroEstado,
    filtroImputable,
    pagina,
    tamanoPagina,
    recarga,
    onSesionExpirada,
  ]);

  const manejarCreacion = async (datos: CrearCuentaInput): Promise<boolean> => {
    if (!referenciasListas || enviando) {
      return false;
    }

    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await crearCuentaPlan(codigoEmpresa, idPlan, datos);

      if (resultado.exito) {
        setMensaje(
          `Cuenta ${resultado.cuenta.codigo_cuenta} registrada correctamente.`,
        );
        setCuentaSeleccionada(resultado.cuenta);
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

  const manejarEdicion = async (datos: EditarCuentaInput): Promise<boolean> => {
    if (!cuentaEnEdicion || enviando) {
      return false;
    }

    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await modificarCuentaPlan(
        codigoEmpresa,
        idPlan,
        cuentaEnEdicion.id_cuenta,
        datos,
      );

      if (resultado.exito) {
        setMensaje(
          `Cuenta ${resultado.cuenta.codigo_cuenta} actualizada correctamente.`,
        );
        setCuentaSeleccionada(resultado.cuenta);
        setCuentaEnEdicion(null);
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

  const seleccionarYConsultar = async (cuenta: CuentaConsulta) => {
    setCuentaSeleccionada(cuenta);
    setCargandoDetalle(true);
    setError(null);

    try {
      const resultado = await consultarCuentaPlan(
        codigoEmpresa,
        idPlan,
        cuenta.id_cuenta,
      );

      if (resultado.exito) {
        setCuentaSeleccionada(resultado.cuenta);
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

  return (
    <section className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#7d0b14]">
          Plan de cuentas · {codigoEmpresa} · {codigoPlan}
        </p>
        <h2 className="text-xl font-bold text-slate-900">
          Catálogo de Cuentas Contables
        </h2>
        <p className="text-xs text-slate-500">
          Empresa activa: {razonSocial}. Consulta paginada y detalle con
          referencia PCGE.
        </p>
      </div>

      {mensaje && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          {mensaje}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      {errorReferencias && <p role="alert">{errorReferencias}</p>}

      <FormularioCuenta
        nodosPcge={nodosPcge}
        cuentasPadre={cuentasPadre}
        enviando={enviando}
        deshabilitado={!referenciasListas}
        onCrear={manejarCreacion}
      />

      {cuentaEnEdicion && (
        <FormularioEdicionCuenta
          key={cuentaEnEdicion.id_cuenta}
          cuenta={cuentaEnEdicion}
          cuentasPadre={cuentasPadre}
          referenciasListas={referenciasListas}
          enviando={enviando}
          onGuardar={manejarEdicion}
          onCancelar={() => setCuentaEnEdicion(null)}
        />
      )}

      {cuentaSeleccionada && (
        <DetalleCuenta
          cuenta={cuentaSeleccionada}
          cargando={cargandoDetalle}
          onCerrar={() => setCuentaSeleccionada(null)}
        />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h3 className="text-sm font-semibold text-slate-800">
            Cuentas registradas ({total})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Buscar cuenta contable"
              placeholder="Buscar por código o nombre…"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPagina(1);
              }}
              className="rounded-md border border-slate-300 px-3 py-1 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            />
            <select
              aria-label="Filtrar cuentas por estado"
              value={filtroEstado}
              onChange={(e) => {
                setFiltroEstado(e.target.value as FiltroEstado);
                setPagina(1);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="TODOS">Todos los estados</option>
              <option value="A">Solo activas</option>
              <option value="I">Solo inactivas</option>
            </select>
            <select
              aria-label="Filtrar por imputabilidad"
              value={filtroImputable}
              onChange={(e) => {
                setFiltroImputable(e.target.value as FiltroImputable);
                setPagina(1);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="TODOS">Todas (imputables y agrupadoras)</option>
              <option value="SI">Solo imputables</option>
              <option value="NO">Solo agrupadoras</option>
            </select>
            <select
              aria-label="Tamaño de página"
              value={tamanoPagina}
              onChange={(e) => {
                setTamanoPagina(Number(e.target.value));
                setPagina(1);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            >
              <option value={10}>10 por página</option>
              <option value={25}>25 por página</option>
              <option value={50}>50 por página</option>
            </select>
          </div>
        </div>

        {cargando ? (
          <p className="text-xs text-slate-500">Cargando cuentas contables…</p>
        ) : cuentas.length === 0 ? (
          <p className="text-xs text-slate-500">
            No se encontraron cuentas contables para los filtros actuales.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Código
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Nombre
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Base PCGE
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Tipo
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">
                    Estado
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-700">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cuentas.map((cuenta) => {
                  const seleccionada =
                    cuentaSeleccionada?.id_cuenta === cuenta.id_cuenta;

                  return (
                    <tr
                      key={cuenta.id_cuenta}
                      className={
                        seleccionada ? 'bg-[#7d0b14]/5' : 'hover:bg-slate-50'
                      }
                    >
                      <td className="px-3 py-2 font-mono font-medium text-slate-900">
                        {cuenta.codigo_cuenta}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {cuenta.nombre_cuenta}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {cuenta.codigo_pcge}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {cuenta.imputable ? 'Imputable' : 'Agrupadora'}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            cuenta.estado_registro === 'A'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cuenta.estado_registro === 'A'
                            ? 'Activa'
                            : 'Inactiva'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {cuenta.estado_registro === 'A' && (
                          <button
                            type="button"
                            disabled={enviando}
                            onClick={() => {
                              setCuentaEnEdicion(cuenta);
                              setError(null);
                              setMensaje(null);
                            }}
                            className="mr-3 font-semibold text-slate-700 hover:underline disabled:opacity-50"
                          >
                            Editar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void seleccionarYConsultar(cuenta)}
                          className="font-semibold text-[#7d0b14] hover:underline"
                        >
                          {seleccionada ? 'Seleccionada' : 'Consultar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={cargando || pagina <= 1}
              onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={cargando || pagina >= totalPaginas}
              onClick={() =>
                setPagina((actual) => Math.min(totalPaginas, actual + 1))
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
