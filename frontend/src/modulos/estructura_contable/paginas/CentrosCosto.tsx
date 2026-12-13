import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  actualizarCentroCosto,
  consultarCentroCosto,
  crearCentroCosto,
  listarCentrosCosto,
  type CentroCosto,
} from '../api/centrosCosto';
import { DetalleCentroCosto } from '../componentes/DetalleCentroCosto';
import { FormularioCentroCosto } from '../componentes/FormularioCentroCosto';

type FiltroEstado = 'TODOS' | 'A' | 'I';

export interface CentrosCostoProps {
  codigoEmpresa: string;
  razonSocial: string;
  esAdministrador: boolean;
  onSesionExpirada?: () => void;
}

function filtrarCentros(
  centros: CentroCosto[],
  filtroEstado: FiltroEstado,
  busqueda: string,
): CentroCosto[] {
  const termino = busqueda.trim().toLowerCase();

  return centros.filter((centro) => {
    if (filtroEstado !== 'TODOS' && centro.estado_registro !== filtroEstado) {
      return false;
    }

    if (!termino) {
      return true;
    }

    return (
      centro.codigo_centro.toLowerCase().includes(termino) ||
      centro.nombre_centro.toLowerCase().includes(termino)
    );
  });
}

export function CentrosCosto(props: CentrosCostoProps) {
  return <ContenidoCentros key={props.codigoEmpresa} {...props} />;
}

function ContenidoCentros({
  codigoEmpresa,
  razonSocial,
  esAdministrador,
  onSesionExpirada,
}: CentrosCostoProps) {
  const [centros, setCentros] = useState<CentroCosto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [listaDisponible, setListaDisponible] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [centroSeleccionado, setCentroSeleccionado] =
    useState<CentroCosto | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [editando, setEditando] = useState(false);
  const [confirmandoEstado, setConfirmandoEstado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const controladorActual = useRef<AbortController | null>(null);
  const controladorDetalle = useRef<AbortController | null>(null);

  const notificarError = useCallback(
    (resultado: { mensaje: string; sesionExpirada?: boolean }) => {
      setError(resultado.mensaje);

      if (resultado.sesionExpirada) {
        setCentros([]);
        setCentroSeleccionado(null);
        setListaDisponible(false);
        onSesionExpirada?.();
      }
    },
    [onSesionExpirada],
  );

  useEffect(() => {
    const controlador = new AbortController();
    controladorActual.current = controlador;
    async function inicializar() {
      setCargando(true);
      setListaDisponible(false);
      setCentros([]);
      setError(null);

      try {
        const resultado = await listarCentrosCosto(
          codigoEmpresa,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (resultado.exito) {
          setCentros(resultado.datos);
          setListaDisponible(true);
        } else {
          setCentroSeleccionado(null);
          notificarError(resultado);
        }
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al consultar centros de costo:', err);
          setCentroSeleccionado(null);
          notificarError({
            mensaje: 'Error de conexión al consultar los centros de costo.',
          });
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }
    void inicializar();

    return () => {
      controlador.abort();
      controladorDetalle.current?.abort();
    };
  }, [codigoEmpresa, recarga, notificarError]);

  const centrosVisibles = useMemo(
    () => filtrarCentros(centros, filtroEstado, busqueda),
    [centros, filtroEstado, busqueda],
  );

  const seleccionarYConsultar = async (centro: CentroCosto) => {
    controladorDetalle.current?.abort();
    const controlador = new AbortController();
    controladorDetalle.current = controlador;
    setCentroSeleccionado(centro);
    setEditando(false);
    setConfirmandoEstado(false);
    setCargandoDetalle(true);
    setError(null);

    try {
      const resultado = await consultarCentroCosto(
        codigoEmpresa,
        centro.codigo_centro,
        controlador.signal,
      );

      if (controlador.signal.aborted) {
        return;
      }

      if (resultado.exito) {
        setCentroSeleccionado(resultado.dato);
      } else {
        setCentroSeleccionado(null);
        notificarError(resultado);
      }
    } catch (err) {
      if (!controlador.signal.aborted) {
        console.error('Error al consultar detalle del centro:', err);
        setCentroSeleccionado(null);
        notificarError({
          mensaje: 'No se pudo consultar el detalle del centro.',
        });
      }
    } finally {
      if (!controlador.signal.aborted) {
        setCargandoDetalle(false);
      }
    }
  };

  const manejarCreacion = async (datos: {
    codigo_centro: string;
    nombre_centro: string;
    codigo_centro_padre: string | null;
  }): Promise<boolean> => {
    if (!esAdministrador || !listaDisponible || cargando || enviando) {
      return false;
    }

    const signal = controladorActual.current?.signal;
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await crearCentroCosto(
        codigoEmpresa,
        { ...datos, estado_registro: 'A' },
        signal,
      );

      if (signal?.aborted) {
        return false;
      }

      if (resultado.exito) {
        controladorDetalle.current?.abort();
        setCargandoDetalle(false);
        setMensaje(
          `Centro de costo ${resultado.dato.codigo_centro} registrado correctamente.`,
        );
        setCentroSeleccionado(resultado.dato);
        setRecarga((actual) => actual + 1);

        return true;
      }

      notificarError(resultado);

      return false;
    } catch (err) {
      if (!signal?.aborted) {
        console.error('Error al registrar el centro:', err);
        notificarError({ mensaje: 'No se pudo registrar el centro de costo.' });
      }

      return false;
    } finally {
      if (!signal?.aborted) {
        setEnviando(false);
      }
    }
  };

  const manejarEdicion = async (datos: {
    codigo_centro: string;
    nombre_centro: string;
    codigo_centro_padre: string | null;
  }): Promise<boolean> => {
    if (
      !centroSeleccionado ||
      !esAdministrador ||
      !listaDisponible ||
      cargando ||
      enviando ||
      cargandoDetalle
    ) {
      return false;
    }

    const signal = controladorActual.current?.signal;
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await actualizarCentroCosto(
        codigoEmpresa,
        centroSeleccionado.codigo_centro,
        {
          nombre_centro: datos.nombre_centro,
          codigo_centro_padre: datos.codigo_centro_padre,
        },
        signal,
      );

      if (signal?.aborted) {
        return false;
      }

      if (resultado.exito) {
        setMensaje(
          `Centro de costo ${resultado.dato.codigo_centro} actualizado correctamente.`,
        );
        setCentroSeleccionado(resultado.dato);
        setEditando(false);
        setRecarga((actual) => actual + 1);

        return true;
      }

      notificarError(resultado);

      return false;
    } catch (err) {
      if (!signal?.aborted) {
        console.error('Error al editar el centro:', err);
        notificarError({ mensaje: 'No se pudo editar el centro de costo.' });
      }

      return false;
    } finally {
      if (!signal?.aborted) {
        setEnviando(false);
      }
    }
  };

  const manejarCambioEstado = async () => {
    if (
      !centroSeleccionado ||
      !esAdministrador ||
      !listaDisponible ||
      cargando ||
      enviando ||
      cargandoDetalle
    ) {
      return;
    }

    const signal = controladorActual.current?.signal;
    const nuevoEstado = centroSeleccionado.estado_registro === 'A' ? 'I' : 'A';
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const resultado = await actualizarCentroCosto(
        codigoEmpresa,
        centroSeleccionado.codigo_centro,
        { estado_registro: nuevoEstado },
        signal,
      );

      if (signal?.aborted) {
        return;
      }

      if (resultado.exito) {
        setMensaje(
          `Centro ${resultado.dato.codigo_centro} marcado como ${nuevoEstado === 'A' ? 'activo' : 'inactivo'}.`,
        );
        setCentroSeleccionado(resultado.dato);
        setConfirmandoEstado(false);
        setRecarga((actual) => actual + 1);
      } else {
        notificarError(resultado);
      }
    } catch (err) {
      if (!signal?.aborted) {
        console.error('Error al cambiar el estado del centro:', err);
        notificarError({ mensaje: 'No se pudo cambiar el estado del centro.' });
      }
    } finally {
      if (!signal?.aborted) {
        setEnviando(false);
      }
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
          Centros de costo · {codigoEmpresa}
        </p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
          Maestro de Centros de Costo
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Empresa activa: {razonSocial}.{' '}
          {esAdministrador
            ? 'Consulta, registro, edición e inactivación.'
            : 'Modo consulta (solo rol ADM puede modificar centros).'}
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
          className="rounded-none border border-red-200 border-l-4 border-l-red-600 bg-red-50/80 px-4 py-3 text-xs font-medium text-red-900"
        >
          {error}
        </div>
      )}

      {esAdministrador && listaDisponible && !editando && (
        <FormularioCentroCosto
          modo="crear"
          centrosDisponibles={centros}
          enviando={enviando || cargando || cargandoDetalle}
          onGuardar={manejarCreacion}
        />
      )}

      {esAdministrador && editando && centroSeleccionado && (
        <FormularioCentroCosto
          key={centroSeleccionado.codigo_centro}
          modo="editar"
          centrosDisponibles={centros}
          centroInicial={centroSeleccionado}
          enviando={enviando || cargando || cargandoDetalle}
          onGuardar={manejarEdicion}
          onCancelar={() => setEditando(false)}
        />
      )}

      {centroSeleccionado && !editando && (
        <DetalleCentroCosto
          centro={centroSeleccionado}
          cargando={cargandoDetalle}
          esAdministrador={esAdministrador}
          confirmandoEstado={confirmandoEstado}
          enviando={enviando || cargando || cargandoDetalle}
          onSolicitarEdicion={() => {
            setConfirmandoEstado(false);
            setEditando(true);
          }}
          onSolicitarCambioEstado={() => setConfirmandoEstado(true)}
          onConfirmarCambioEstado={manejarCambioEstado}
          onCancelarCambioEstado={() => setConfirmandoEstado(false)}
          onCerrarDetalle={() => {
            controladorDetalle.current?.abort();
            setCargandoDetalle(false);
            setCentroSeleccionado(null);
            setConfirmandoEstado(false);
          }}
        />
      )}

      <div className="space-y-4 rounded-none border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-800">
            Centros registrados
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Buscar centro de costo"
              placeholder="Buscar por código o nombre…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            />
            <select
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
              className="rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none"
            >
              <option value="TODOS">Todos (activos e inactivos)</option>
              <option value="A">Solo activos</option>
              <option value="I">Solo inactivos</option>
            </select>
          </div>
        </div>

        {cargando ? (
          <p className="py-2 text-xs text-slate-500">
            Cargando centros de costo…
          </p>
        ) : centrosVisibles.length === 0 ? (
          <p className="border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
            No hay centros de costo registrados para los criterios actuales.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="border-b-2 border-slate-300 bg-slate-100/90">
                <tr>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Código
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Nombre
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Centro padre
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Estado
                  </th>
                  <th className="px-3.5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {centrosVisibles.map((centro) => {
                  const seleccionado =
                    centroSeleccionado?.codigo_centro === centro.codigo_centro;

                  return (
                    <tr
                      key={centro.codigo_centro}
                      className={
                        seleccionado
                          ? 'border-l-2 border-l-[#7d0b14] bg-[#7d0b14]/[0.06]'
                          : 'transition-colors hover:bg-[#7d0b14]/[0.03]'
                      }
                    >
                      <td className="px-3.5 py-2.5 font-mono font-semibold tabular-nums text-slate-900">
                        {centro.codigo_centro}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800">
                        {centro.nombre_centro}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-500">
                        {centro.codigo_centro_padre ?? '—'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-block rounded-none border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            centro.estado_registro === 'A'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-300 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {centro.estado_registro === 'A'
                            ? 'Activo'
                            : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={enviando}
                          onClick={() => void seleccionarYConsultar(centro)}
                          className={`rounded-none border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                            seleccionado
                              ? 'border-[#7d0b14] bg-[#7d0b14] text-white'
                              : 'border-[#7d0b14]/30 bg-[#7d0b14]/[0.04] text-[#7d0b14] hover:bg-[#7d0b14] hover:text-white'
                          }`}
                        >
                          {seleccionado ? 'Seleccionado' : 'Consultar'}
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
