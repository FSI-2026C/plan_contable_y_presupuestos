import React, { useState } from 'react';
import type { CentroCosto } from '../api/centrosCosto';

export interface FormularioCentroCostoProps {
  modo: 'crear' | 'editar';
  centrosDisponibles: CentroCosto[];
  centroInicial?: CentroCosto | null;
  enviando: boolean;
  onGuardar: (datos: {
    codigo_centro: string;
    nombre_centro: string;
    codigo_centro_padre: string | null;
  }) => Promise<boolean>;
  onCancelar?: () => void;
}

export function FormularioCentroCosto({
  modo,
  centrosDisponibles,
  centroInicial,
  enviando,
  onGuardar,
  onCancelar,
}: FormularioCentroCostoProps) {
  const [codigoCentro, setCodigoCentro] = useState<string>(
    centroInicial?.codigo_centro ?? '',
  );
  const [nombreCentro, setNombreCentro] = useState<string>(
    centroInicial?.nombre_centro ?? '',
  );
  const [codigoPadre, setCodigoPadre] = useState<string>(
    centroInicial?.codigo_centro_padre ?? '',
  );

  const opcionesPadre = centrosDisponibles.filter(
    (c) =>
      c.estado_registro === 'A' &&
      c.codigo_centro !== centroInicial?.codigo_centro,
  );

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const exito = await onGuardar({
      codigo_centro: codigoCentro.trim(),
      nombre_centro: nombreCentro.trim(),
      codigo_centro_padre: codigoPadre ? codigoPadre : null,
    });

    if (exito && modo === 'crear') {
      setCodigoCentro('');
      setNombreCentro('');
      setCodigoPadre('');
    }
  };

  return (
    <form
      onSubmit={(e) => void manejarEnvio(e)}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-800">
          {modo === 'crear'
            ? 'Registrar nuevo centro de costo'
            : `Editar centro ${centroInicial?.codigo_centro ?? ''}`}
        </h4>
        {onCancelar && (
          <button
            type="button"
            onClick={onCancelar}
            className="text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            Cancelar
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`codigo-centro-${modo}`}
            className="block text-xs font-medium text-slate-700"
          >
            Código de centro
          </label>
          <input
            id={`codigo-centro-${modo}`}
            type="text"
            required
            maxLength={24}
            disabled={modo === 'editar' || enviando}
            placeholder="ADM"
            value={codigoCentro}
            onChange={(e) => setCodigoCentro(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor={`nombre-centro-${modo}`}
            className="block text-xs font-medium text-slate-700"
          >
            Nombre del centro
          </label>
          <input
            id={`nombre-centro-${modo}`}
            type="text"
            required
            disabled={enviando}
            placeholder="Administración General"
            value={nombreCentro}
            onChange={(e) => setNombreCentro(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor={`padre-centro-${modo}`}
            className="block text-xs font-medium text-slate-700"
          >
            Centro padre (opcional)
          </label>
          <select
            id={`padre-centro-${modo}`}
            disabled={enviando}
            value={codigoPadre}
            onChange={(e) => setCodigoPadre(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 shadow-sm focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100"
          >
            <option value="">Sin centro padre</option>
            {opcionesPadre.map((centro) => (
              <option key={centro.codigo_centro} value={centro.codigo_centro}>
                {centro.codigo_centro} - {centro.nombre_centro}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        {onCancelar && (
          <button
            type="button"
            disabled={enviando}
            onClick={onCancelar}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="rounded-lg bg-[#7d0b14] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#650910] disabled:opacity-50"
        >
          {enviando
            ? 'Guardando…'
            : modo === 'crear'
              ? 'Registrar centro'
              : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
