import React, { useState } from 'react';
import type {
  CrearCuentaInput,
  CuentaConsulta,
  NodoPcge,
} from '../api/cuentas';

export interface FormularioCuentaProps {
  nodosPcge: NodoPcge[];
  cuentasPadre: CuentaConsulta[];
  enviando: boolean;
  deshabilitado?: boolean;
  onCrear: (datos: CrearCuentaInput) => Promise<boolean>;
}

function obtenerFechaActual(): string {
  return new Date().toISOString().slice(0, 10);
}

export function FormularioCuenta({
  nodosPcge,
  cuentasPadre,
  enviando,
  deshabilitado = false,
  onCrear,
}: FormularioCuentaProps) {
  const [codigoPcge, setCodigoPcge] = useState<string>('');
  const [idPadre, setIdPadre] = useState<string>('');
  const [codigoCuenta, setCodigoCuenta] = useState<string>('');
  const [nombreCuenta, setNombreCuenta] = useState<string>('');
  const [naturaleza, setNaturaleza] = useState<'D' | 'A'>('D');
  const [imputable, setImputable] = useState<boolean>(true);
  const [requiereCentro, setRequiereCentro] = useState<boolean>(false);
  const [presupuestable, setPresupuestable] = useState<boolean>(false);
  const [fechaInicio, setFechaInicio] = useState<string>(obtenerFechaActual);
  const [fechaFin, setFechaFin] = useState<string>('');

  const opcionesPadre = cuentasPadre.filter(
    (c) => !c.imputable && c.estado_registro === 'A',
  );

  const manejarCambioPcge = (nuevoCodigo: string) => {
    setCodigoPcge(nuevoCodigo);

    if (nuevoCodigo && !codigoCuenta.trim()) {
      setCodigoCuenta(nuevoCodigo);
    }
  };

  const manejarCambioImputable = (marcado: boolean) => {
    setImputable(marcado);

    if (!marcado) {
      setRequiereCentro(false);
      setPresupuestable(false);
    }
  };

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (enviando || deshabilitado) {
      return;
    }

    const exito = await onCrear({
      codigo_pcge: codigoPcge,
      id_padre: idPadre ? idPadre : null,
      codigo_cuenta: codigoCuenta.trim(),
      nombre_cuenta: nombreCuenta.trim(),
      naturaleza,
      imputable,
      requiere_centro: imputable ? requiereCentro : false,
      presupuestable: imputable ? presupuestable : false,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin ? fechaFin : null,
    });

    if (exito) {
      setCodigoCuenta('');
      setNombreCuenta('');
      setIdPadre('');
      setFechaFin('');
    }
  };

  return (
    <form
      onSubmit={(e) => void manejarEnvio(e)}
      className="space-y-4 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-200 pb-3">
        <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-800">
          Registrar nueva cuenta contable
        </h3>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="referencia-pcge-cuenta"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Referencia PCGE
          </label>
          <select
            id="referencia-pcge-cuenta"
            required
            disabled={enviando || deshabilitado}
            value={codigoPcge}
            onChange={(e) => manejarCambioPcge(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">Seleccione referencia PCGE</option>
            {nodosPcge.map((nodo) => (
              <option key={nodo.codigo_pcge} value={nodo.codigo_pcge}>
                {nodo.codigo_pcge} - {nodo.descripcion}
                {nodo.es_hoja ? ' (Final)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="padre-cuenta"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Cuenta padre (opcional)
          </label>
          <select
            id="padre-cuenta"
            disabled={enviando || deshabilitado}
            value={idPadre}
            onChange={(e) => setIdPadre(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">Sin cuenta padre</option>
            {opcionesPadre.map((cuenta) => (
              <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                {cuenta.codigo_cuenta} - {cuenta.nombre_cuenta}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="codigo-cuenta-nueva"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Código de cuenta
          </label>
          <input
            id="codigo-cuenta-nueva"
            type="text"
            required
            maxLength={24}
            pattern="[0-9]{1,24}"
            disabled={enviando || deshabilitado}
            placeholder="6211001"
            value={codigoCuenta}
            onChange={(e) => setCodigoCuenta(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="nombre-cuenta-nueva"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Nombre de cuenta
          </label>
          <input
            id="nombre-cuenta-nueva"
            type="text"
            required
            maxLength={150}
            disabled={enviando || deshabilitado}
            placeholder="Sueldos administrativos"
            value={nombreCuenta}
            onChange={(e) => setNombreCuenta(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="naturaleza-cuenta-nueva"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Naturaleza
          </label>
          <select
            id="naturaleza-cuenta-nueva"
            disabled={enviando || deshabilitado}
            value={naturaleza}
            onChange={(e) => setNaturaleza(e.target.value as 'D' | 'A')}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="D">D - Deudora</option>
            <option value="A">A - Acreedora</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="fecha-inicio-cuenta"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Inicio
            </label>
            <input
              id="fecha-inicio-cuenta"
              type="date"
              required
              disabled={enviando || deshabilitado}
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="fecha-fin-cuenta"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Fin (opcional)
            </label>
            <input
              id="fecha-fin-cuenta"
              type="date"
              disabled={enviando || deshabilitado}
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6 border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-700">
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={imputable}
            disabled={enviando || deshabilitado}
            onChange={(e) => manejarCambioImputable(e.target.checked)}
            className="rounded-none accent-[#7d0b14]"
          />
          <span>Cuenta imputable</span>
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={requiereCentro}
            disabled={enviando || deshabilitado || !imputable}
            onChange={(e) => setRequiereCentro(e.target.checked)}
            className="rounded-none accent-[#7d0b14]"
          />
          <span>Requiere centro de costo</span>
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={presupuestable}
            disabled={enviando || deshabilitado || !imputable}
            onChange={(e) => setPresupuestable(e.target.checked)}
            className="rounded-none accent-[#7d0b14]"
          />
          <span>Presupuestable</span>
        </label>
      </div>

      <div className="flex justify-end border-t border-slate-200 pt-4">
        <button
          type="submit"
          disabled={enviando || deshabilitado}
          className="rounded-none bg-[#7d0b14] px-4 py-2 text-xs font-semibold tracking-wide text-white hover:bg-[#5e080f] disabled:opacity-50"
        >
          {enviando ? 'Registrando…' : 'Registrar cuenta'}
        </button>
      </div>
    </form>
  );
}
