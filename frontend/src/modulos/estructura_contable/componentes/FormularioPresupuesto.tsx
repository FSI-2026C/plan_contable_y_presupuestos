import React, { useState } from 'react';
import type { CrearPresupuestoInput } from '../api/presupuestos';

export interface FormularioPresupuestoProps {
  enviando: boolean;
  onCrear: (datos: CrearPresupuestoInput) => Promise<boolean>;
}

export function FormularioPresupuesto({
  enviando,
  onCrear,
}: FormularioPresupuestoProps) {
  const [codigoPresupuesto, setCodigoPresupuesto] = useState<string>('');
  const [nombrePresupuesto, setNombrePresupuesto] = useState<string>('');
  const [anio, setAnio] = useState<number>(() => new Date().getFullYear());
  const [version, setVersion] = useState<number>(1);
  const [codigoMoneda, setCodigoMoneda] = useState<string>('PEN');

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const exito = await onCrear({
      codigo_presupuesto: codigoPresupuesto.trim(),
      nombre_presupuesto: nombrePresupuesto.trim(),
      anio,
      version,
      codigo_moneda: codigoMoneda.trim().toUpperCase() || 'PEN',
    });

    if (exito) {
      setCodigoPresupuesto('');
      setNombrePresupuesto('');
    }
  };

  return (
    <form
      onSubmit={(e) => void manejarEnvio(e)}
      className="rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <h3 className="text-sm font-bold tracking-tight text-slate-900">
          Crear cabecera de presupuesto (BOR)
        </h3>
        <span className="rounded-none border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
          Estado inicial: BOR · Moneda esencial: PEN
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="codigo-presupuesto"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Código de presupuesto
          </label>
          <input
            id="codigo-presupuesto"
            type="text"
            required
            maxLength={24}
            disabled={enviando}
            placeholder="PRES-2026-V1"
            value={codigoPresupuesto}
            onChange={(e) => setCodigoPresupuesto(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="nombre-presupuesto"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Nombre del presupuesto
          </label>
          <input
            id="nombre-presupuesto"
            type="text"
            maxLength={150}
            disabled={enviando}
            placeholder="Presupuesto Operativo Anual"
            value={nombrePresupuesto}
            onChange={(e) => setNombrePresupuesto(e.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="anio-presupuesto"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Año
          </label>
          <input
            id="anio-presupuesto"
            type="number"
            required
            min={2000}
            max={2100}
            disabled={enviando}
            value={anio}
            onChange={(e) => setAnio(Number(e.target.value))}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="version-presupuesto"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Versión
            </label>
            <input
              id="version-presupuesto"
              type="number"
              required
              min={1}
              max={32767}
              disabled={enviando}
              value={version}
              onChange={(e) => setVersion(Number(e.target.value))}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono tabular-nums text-xs text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="moneda-presupuesto"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Moneda
            </label>
            <input
              id="moneda-presupuesto"
              type="text"
              required
              maxLength={3}
              disabled={enviando}
              value={codigoMoneda}
              onChange={(e) => setCodigoMoneda(e.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono tabular-nums text-xs uppercase text-slate-900 transition-colors focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-3">
        <button
          type="submit"
          disabled={enviando}
          className="rounded-none bg-[#7d0b14] px-5 py-2 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#650910] disabled:opacity-50"
        >
          {enviando ? 'Guardando…' : 'Crear borrador'}
        </button>
      </div>
    </form>
  );
}
