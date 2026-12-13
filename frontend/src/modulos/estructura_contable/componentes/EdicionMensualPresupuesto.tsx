import React, { useEffect, useMemo, useState } from 'react';
import {
  crearTechoPresupuesto,
  editarTechoPresupuesto,
  guardarAsignacionMensual,
  listarAsignacionesTecho,
  listarTechosPresupuesto,
  type AsignacionSalida,
  type MesPresupuesto,
  type TechoSalida,
} from '../api/asignaciones';
import { listarCentrosCosto, type CentroCosto } from '../api/centrosCosto';
import { listarCuentasPlan, type CuentaConsulta } from '../api/cuentas';
import type { Presupuesto } from '../api/presupuestos';

const MESES: { numero: MesPresupuesto; nombre: string }[] = [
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

export interface EdicionMensualPresupuestoProps {
  codigoEmpresa: string;
  idPlan: string;
  presupuesto: Presupuesto;
  onSesionExpirada?: () => void;
}

type ConsultaAsignaciones = {
  clave: string;
  estado: 'cargando' | 'lista' | 'error';
  datos: AsignacionSalida[];
};

async function cargarCuentasPresupuestables(
  codigoEmpresa: string,
  idPlan: string,
  signal: AbortSignal,
) {
  const cuentas = new Map<string, CuentaConsulta>();
  let pagina = 1;
  let totalPaginas = 1;

  do {
    const resultado = await listarCuentasPlan(
      codigoEmpresa,
      idPlan,
      { estado_registro: 'A', imputable: true, pagina, tamano_pagina: 100 },
      signal,
    );

    if (signal.aborted) {
      return { exito: false as const, mensaje: 'Consulta cancelada.' };
    }

    if (!resultado.exito) {
      return resultado;
    }

    for (const cuenta of resultado.pagina.resultados) {
      if (cuenta.presupuestable) {
        cuentas.set(cuenta.id_cuenta, cuenta);
      }
    }

    totalPaginas = resultado.pagina.total_paginas;
    pagina += 1;
  } while (pagina <= totalPaginas);

  return { exito: true as const, cuentas: [...cuentas.values()] };
}

export function EdicionMensualPresupuesto(
  props: EdicionMensualPresupuestoProps,
) {
  const claveContexto = `${props.codigoEmpresa}:${props.idPlan}:${props.presupuesto.id_presupuesto}`;

  return <EdicionMensualContenido key={claveContexto} {...props} />;
}

function EdicionMensualContenido({
  codigoEmpresa,
  idPlan,
  presupuesto,
  onSesionExpirada,
}: EdicionMensualPresupuestoProps) {
  const [techos, setTechos] = useState<TechoSalida[]>([]);
  const [centros, setCentros] = useState<CentroCosto[]>([]);
  const [cuentas, setCuentas] = useState<CuentaConsulta[]>([]);
  const [techoSeleccionadoId, setTechoSeleccionadoId] = useState<string>('');
  const [consultaAsignaciones, setConsultaAsignaciones] =
    useState<ConsultaAsignaciones>({
      clave: '',
      estado: 'cargando',
      datos: [],
    });
  const [cuentaSeleccionadaId, setCuentaSeleccionadaId] = useState<string>('');
  const [borradoresMes, setBorradoresMes] = useState<Record<string, string>>(
    {},
  );
  const [nuevoCentro, setNuevoCentro] = useState<string>('');
  const [nuevoImporteAnual, setNuevoImporteAnual] = useState<string>('');
  const [edicionTechoImporte, setEdicionTechoImporte] = useState<string | null>(
    null,
  );
  const [cargando, setCargando] = useState<boolean>(true);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [recarga, setRecarga] = useState<number>(0);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const esBorrador = (presupuesto.estado_presupuesto ?? 'BOR') === 'BOR';
  const claveAsignaciones = `${techoSeleccionadoId}:${recarga}`;
  const asignacionesListas =
    !!techoSeleccionadoId &&
    consultaAsignaciones.clave === claveAsignaciones &&
    consultaAsignaciones.estado === 'lista';
  const asignaciones = asignacionesListas ? consultaAsignaciones.datos : [];

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarBase() {
      setCargando(true);
      setError(null);

      try {
        const [resTechos, resCentros, resCuentas] = await Promise.all([
          listarTechosPresupuesto(
            codigoEmpresa,
            idPlan,
            presupuesto.id_presupuesto,
            controlador.signal,
          ),
          listarCentrosCosto(codigoEmpresa, controlador.signal),
          cargarCuentasPresupuestables(
            codigoEmpresa,
            idPlan,
            controlador.signal,
          ),
        ]);

        if (controlador.signal.aborted) {
          return;
        }

        if (!resTechos.exito) {
          if (resTechos.sesionExpirada && onSesionExpirada) {
            onSesionExpirada();

            return;
          }

          setError(resTechos.mensaje);
          setTechos([]);

          return;
        }

        if (!resCentros.exito) {
          setError(resCentros.mensaje);
          setTechos([]);

          return;
        }

        if (!resCuentas.exito) {
          if (resCuentas.sesionExpirada && onSesionExpirada) {
            onSesionExpirada();

            return;
          }

          setError(resCuentas.mensaje);
          setTechos([]);

          return;
        }

        setTechos(resTechos.techos);
        setTechoSeleccionadoId((actual) =>
          resTechos.techos.some((t) => t.id_techo === actual)
            ? actual
            : (resTechos.techos[0]?.id_techo ?? ''),
        );
        const activos = resCentros.datos.filter(
          (c) => c.estado_registro === 'A',
        );
        setCentros(activos);
        setNuevoCentro((actual) =>
          activos.some((c) => c.codigo_centro === actual)
            ? actual
            : (activos[0]?.codigo_centro ?? ''),
        );
        setCuentas(resCuentas.cuentas);
        setCuentaSeleccionadaId((actual) =>
          resCuentas.cuentas.some((c) => c.id_cuenta === actual)
            ? actual
            : (resCuentas.cuentas[0]?.id_cuenta ?? ''),
        );
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar techos y catálogos:', err);
          setError('Error de conexión al cargar techos del presupuesto.');
          setTechos([]);
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargarBase();

    return () => controlador.abort();
  }, [
    codigoEmpresa,
    idPlan,
    presupuesto.id_presupuesto,
    recarga,
    onSesionExpirada,
  ]);

  const techoActivo = useMemo(
    () => techos.find((t) => t.id_techo === techoSeleccionadoId) ?? null,
    [techos, techoSeleccionadoId],
  );

  const valorTechoEditado =
    edicionTechoImporte ?? techoActivo?.importe_anual ?? '';

  useEffect(() => {
    if (!techoSeleccionadoId) {
      return;
    }

    const controlador = new AbortController();

    async function cargarAsignaciones() {
      setConsultaAsignaciones({
        clave: claveAsignaciones,
        estado: 'cargando',
        datos: [],
      });

      try {
        const res = await listarAsignacionesTecho(
          codigoEmpresa,
          idPlan,
          presupuesto.id_presupuesto,
          techoSeleccionadoId,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (res.exito) {
          setConsultaAsignaciones({
            clave: claveAsignaciones,
            estado: 'lista',
            datos: res.asignaciones,
          });
        } else {
          if (res.sesionExpirada && onSesionExpirada) {
            onSesionExpirada();

            return;
          }

          setError(res.mensaje);
          setConsultaAsignaciones({
            clave: claveAsignaciones,
            estado: 'error',
            datos: [],
          });
        }
      } catch (err) {
        if (!controlador.signal.aborted) {
          console.error('Error al cargar asignaciones:', err);
          setError('No se pudieron cargar las asignaciones del centro.');
          setConsultaAsignaciones({
            clave: claveAsignaciones,
            estado: 'error',
            datos: [],
          });
        }
      }
    }

    void cargarAsignaciones();

    return () => controlador.abort();
  }, [
    codigoEmpresa,
    idPlan,
    presupuesto.id_presupuesto,
    techoSeleccionadoId,
    claveAsignaciones,
    recarga,
    onSesionExpirada,
  ]);

  const manejarCrearTecho = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!esBorrador || cargando || enviando) {
      return;
    }

    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const res = await crearTechoPresupuesto(
        codigoEmpresa,
        idPlan,
        presupuesto.id_presupuesto,
        {
          codigo_centro: nuevoCentro,
          importe_anual: nuevoImporteAnual.trim(),
        },
      );

      if (res.exito) {
        setMensaje(
          `Techo registrado para ${res.techo.codigo_centro} por ${res.techo.importe_anual} ${presupuesto.codigo_moneda ?? 'PEN'}.`,
        );
        setNuevoImporteAnual('');
        setTechoSeleccionadoId(res.techo.id_techo);
        setRecarga((actual) => actual + 1);
      } else {
        if (res.sesionExpirada && onSesionExpirada) {
          onSesionExpirada();

          return;
        }

        setError(res.mensaje);
      }
    } finally {
      setEnviando(false);
    }
  };

  const manejarEditarTecho = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!techoActivo || !esBorrador || cargando || enviando) {
      return;
    }

    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const res = await editarTechoPresupuesto(
        codigoEmpresa,
        idPlan,
        presupuesto.id_presupuesto,
        techoActivo.id_techo,
        { importe_anual: valorTechoEditado.trim() },
      );

      if (res.exito) {
        setMensaje(
          `Techo de ${res.techo.codigo_centro} actualizado a ${res.techo.importe_anual}.`,
        );
        setEdicionTechoImporte(null);
        setRecarga((actual) => actual + 1);
      } else {
        if (res.sesionExpirada && onSesionExpirada) {
          onSesionExpirada();

          return;
        }

        setError(res.mensaje);
      }
    } finally {
      setEnviando(false);
    }
  };

  const obtenerImporteMes = (mesNumero: number): string => {
    if (!asignacionesListas) {
      return '';
    }

    const clave = `${techoSeleccionadoId}-${cuentaSeleccionadaId}-${mesNumero}`;

    if (clave in borradoresMes) {
      return borradoresMes[clave] ?? '0.00';
    }

    const encontrada = asignaciones.find(
      (a) => a.id_cuenta === cuentaSeleccionadaId && a.mes === mesNumero,
    );

    return encontrada?.importe ?? '0.00';
  };

  const manejarGuardarMes = async (mesNumero: MesPresupuesto) => {
    if (
      !techoActivo ||
      !cuentaSeleccionadaId ||
      !esBorrador ||
      cargando ||
      enviando ||
      !asignacionesListas
    ) {
      return;
    }

    const clave = `${techoSeleccionadoId}-${cuentaSeleccionadaId}-${mesNumero}`;
    const importeTexto = obtenerImporteMes(mesNumero).trim();

    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      const res = await guardarAsignacionMensual(
        codigoEmpresa,
        idPlan,
        presupuesto.id_presupuesto,
        techoActivo.id_techo,
        cuentaSeleccionadaId,
        mesNumero,
        { importe: importeTexto },
      );

      if (res.exito) {
        setMensaje(
          `Asignación guardada para mes ${mesNumero}: ${res.asignacion.importe}.`,
        );
        setBorradoresMes((prev) => {
          const copia = { ...prev };

          delete copia[clave];

          return copia;
        });
        setRecarga((actual) => actual + 1);
      } else {
        if (res.sesionExpirada && onSesionExpirada) {
          onSesionExpirada();

          return;
        }

        setError(res.mensaje);
      }
    } finally {
      setEnviando(false);
    }
  };

  const moneda = presupuesto.codigo_moneda ?? 'PEN';

  return (
    <div className="rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
            Techos y distribución mensual ({presupuesto.anio} · {moneda})
          </span>
          <h4 className="mt-0.5 font-mono tabular-nums text-base font-bold tracking-tight text-slate-900">
            {presupuesto.codigo_presupuesto}
          </h4>
        </div>
        {!esBorrador && (
          <span className="rounded-none border border-slate-300 bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
            Solo lectura (estado {presupuesto.estado_presupuesto})
          </span>
        )}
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

      {/* Alta de techo por centro */}
      {esBorrador && (
        <form
          onSubmit={(e) => void manejarCrearTecho(e)}
          className="grid gap-4 rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-slate-50/70 p-4 sm:grid-cols-3 sm:items-end"
        >
          <div>
            <label
              htmlFor="nuevo-techo-centro"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Centro de costo
            </label>
            <select
              id="nuevo-techo-centro"
              required
              disabled={enviando || cargando}
              value={nuevoCentro}
              onChange={(e) => setNuevoCentro(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
            >
              {centros.length === 0 ? (
                <option value="">Sin centros activos</option>
              ) : (
                centros.map((c) => (
                  <option key={c.codigo_centro} value={c.codigo_centro}>
                    {c.codigo_centro} - {c.nombre_centro}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label
              htmlFor="nuevo-techo-importe"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Techo anual ({moneda})
            </label>
            <input
              id="nuevo-techo-importe"
              type="text"
              inputMode="decimal"
              required
              disabled={enviando}
              placeholder="12000.00"
              value={nuevoImporteAnual}
              onChange={(e) => setNuevoImporteAnual(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={enviando || cargando || !nuevoCentro}
            className="rounded-none bg-[#7d0b14] px-4 py-2 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#650910] disabled:opacity-50"
          >
            Agregar techo
          </button>
        </form>
      )}

      {/* Listado de techos con totales del backend */}
      {cargando ? (
        <p className="text-xs text-slate-500">Cargando techos del plan…</p>
      ) : techos.length === 0 ? (
        <p className="text-xs text-slate-500">
          No hay techos registrados en este presupuesto.
        </p>
      ) : (
        <div className="space-y-5">
          <div className="overflow-x-auto border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-100/90 border-b-2 border-slate-300">
                <tr>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Centro
                  </th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Techo anual
                  </th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Total asignado
                  </th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Saldo disponible
                  </th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {techos.map((techo) => {
                  const activo = techo.id_techo === techoSeleccionadoId;

                  return (
                    <tr
                      key={techo.id_techo}
                      className={
                        activo
                          ? 'bg-[#7d0b14]/[0.04]'
                          : 'transition-colors hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono tabular-nums font-semibold text-slate-900">
                        {techo.codigo_centro}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {techo.importe_anual}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {techo.total_asignado}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {techo.saldo_disponible}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setTechoSeleccionadoId(techo.id_techo);
                            setEdicionTechoImporte(null);
                          }}
                          className={`rounded-none px-2.5 py-1 text-xs font-semibold transition-colors ${
                            activo
                              ? 'border border-[#7d0b14]/30 bg-[#7d0b14]/10 text-[#7d0b14]'
                              : 'border border-transparent text-[#7d0b14] hover:border-[#7d0b14]/30 hover:bg-[#7d0b14]/5'
                          }`}
                        >
                          {activo ? 'Seleccionado' : 'Distribuir'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {techoActivo && (
            <div className="space-y-4 border-t-2 border-slate-200 pt-5">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-3.5">
                <div>
                  <h5 className="text-sm font-bold tracking-tight text-slate-900">
                    Edición mensual · Centro {techoActivo.codigo_centro}
                  </h5>
                  <p className="mt-1 text-xs text-slate-600">
                    Techo:{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {techoActivo.importe_anual}
                    </span>{' '}
                    | Asignado:{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {techoActivo.total_asignado}
                    </span>{' '}
                    | Disponible:{' '}
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {techoActivo.saldo_disponible}
                    </span>
                  </p>
                </div>

                {esBorrador && (
                  <form
                    onSubmit={(e) => void manejarEditarTecho(e)}
                    className="flex items-end gap-2"
                  >
                    <div>
                      <label
                        htmlFor="editar-techo-importe"
                        className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600"
                      >
                        Ajustar techo anual
                      </label>
                      <input
                        id="editar-techo-importe"
                        type="text"
                        inputMode="decimal"
                        required
                        disabled={enviando}
                        value={valorTechoEditado}
                        onChange={(e) => setEdicionTechoImporte(e.target.value)}
                        className="mt-1 w-36 rounded-none border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={enviando}
                      className="rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Actualizar techo
                    </button>
                  </form>
                )}
              </div>

              <div className="max-w-md space-y-2">
                {!asignacionesListas &&
                  (consultaAsignaciones.clave === claveAsignaciones &&
                  consultaAsignaciones.estado === 'error' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRecarga((actual) => actual + 1);
                      }}
                      className="rounded-none border border-[#7d0b14] bg-white px-3 py-1.5 text-xs font-semibold text-[#7d0b14] transition-colors hover:bg-[#7d0b14]/5"
                    >
                      Reintentar asignaciones
                    </button>
                  ) : (
                    <p
                      aria-live="polite"
                      className="text-xs font-medium text-slate-500"
                    >
                      Cargando asignaciones del centro…
                    </p>
                  ))}
                <div>
                  <label
                    htmlFor="cuenta-asignacion-mensual"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Cuenta contable presupuestable
                  </label>
                  <select
                    id="cuenta-asignacion-mensual"
                    value={cuentaSeleccionadaId}
                    onChange={(e) => setCuentaSeleccionadaId(e.target.value)}
                    className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none"
                  >
                    {cuentas.length === 0 ? (
                      <option value="">
                        No hay cuentas imputables presupuestables
                      </option>
                    ) : (
                      cuentas.map((cuenta) => (
                        <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                          {cuenta.codigo_cuenta} - {cuenta.nombre_cuenta}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {cuentaSeleccionadaId && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {MESES.map((mes) => (
                    <div
                      key={mes.numero}
                      className="rounded-none border border-slate-200 border-t-2 border-t-slate-300 bg-white p-3.5 space-y-2 transition-colors focus-within:border-t-[#7d0b14]"
                    >
                      <label
                        htmlFor={`mes-${mes.numero}`}
                        className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700"
                      >
                        {mes.numero}. {mes.nombre}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`mes-${mes.numero}`}
                          type="text"
                          inputMode="decimal"
                          disabled={
                            !esBorrador || enviando || !asignacionesListas
                          }
                          value={obtenerImporteMes(mes.numero)}
                          onChange={(e) => {
                            const clave = `${techoSeleccionadoId}-${cuentaSeleccionadaId}-${mes.numero}`;

                            setBorradoresMes((prev) => ({
                              ...prev,
                              [clave]: e.target.value,
                            }));
                          }}
                          className="w-full rounded-none border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                        />
                        {esBorrador && (
                          <button
                            type="button"
                            disabled={enviando || !asignacionesListas}
                            onClick={() => void manejarGuardarMes(mes.numero)}
                            className="shrink-0 rounded-none bg-[#7d0b14] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#650910] disabled:opacity-50"
                          >
                            Guardar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
