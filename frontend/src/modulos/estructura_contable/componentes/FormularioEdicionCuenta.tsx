import { useState, type FormEvent } from 'react';
import type { CuentaConsulta, EditarCuentaInput } from '../api/cuentas';

export interface FormularioEdicionCuentaProps {
  cuenta: CuentaConsulta;
  cuentasPadre: CuentaConsulta[];
  referenciasListas: boolean;
  enviando: boolean;
  onGuardar: (datos: EditarCuentaInput) => Promise<boolean>;
  onCancelar: () => void;
}

export function FormularioEdicionCuenta({
  cuenta,
  cuentasPadre,
  referenciasListas,
  enviando,
  onGuardar,
  onCancelar,
}: FormularioEdicionCuentaProps) {
  const [idPadre, setIdPadre] = useState(cuenta.id_cuenta_padre ?? '');
  const [nombreCuenta, setNombreCuenta] = useState(cuenta.nombre_cuenta);
  const [fechaInicio, setFechaInicio] = useState(cuenta.fecha_inicio);
  const [fechaFin, setFechaFin] = useState(cuenta.fecha_fin ?? '');
  const opcionesPadre = cuentasPadre.filter(
    (opcion) =>
      opcion.id_cuenta !== cuenta.id_cuenta &&
      !opcion.imputable &&
      opcion.estado_registro === 'A',
  );
  const padreActualNoDisponible =
    cuenta.id_cuenta_padre !== null &&
    !opcionesPadre.some(
      (opcion) => opcion.id_cuenta === cuenta.id_cuenta_padre,
    );

  const manejarEnvio = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();

    if (enviando) {
      return;
    }

    await onGuardar({
      nombre_cuenta: nombreCuenta.trim(),
      id_cuenta_padre: idPadre || null,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin || null,
    });
  };

  return (
    <form
      onSubmit={(evento) => void manejarEnvio(evento)}
      className="space-y-4 rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-200 pb-3">
        <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-800">
          Editar cuenta {cuenta.codigo_cuenta}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          El código, la referencia PCGE y el estado no se pueden modificar.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="nombre-cuenta-editar"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Nombre de cuenta
          </label>
          <input
            id="nombre-cuenta-editar"
            type="text"
            required
            maxLength={150}
            disabled={enviando}
            value={nombreCuenta}
            onChange={(evento) => setNombreCuenta(evento.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="padre-cuenta-editar"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            Cuenta padre
          </label>
          <select
            id="padre-cuenta-editar"
            disabled={enviando || !referenciasListas}
            value={idPadre}
            onChange={(evento) => setIdPadre(evento.target.value)}
            className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">Sin cuenta padre</option>
            {padreActualNoDisponible && (
              <option value={cuenta.id_cuenta_padre ?? ''}>
                {cuenta.codigo_cuenta_padre} · Padre actual
              </option>
            )}
            {opcionesPadre.map((opcion) => (
              <option key={opcion.id_cuenta} value={opcion.id_cuenta}>
                {opcion.codigo_cuenta} - {opcion.nombre_cuenta}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="fecha-inicio-cuenta-editar"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Inicio de vigencia
            </label>
            <input
              id="fecha-inicio-cuenta-editar"
              type="date"
              required
              disabled={enviando}
              value={fechaInicio}
              onChange={(evento) => setFechaInicio(evento.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="fecha-fin-cuenta-editar"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
            >
              Fin de vigencia
            </label>
            <input
              id="fecha-fin-cuenta-editar"
              type="date"
              min={fechaInicio}
              disabled={enviando}
              value={fechaFin}
              onChange={(evento) => setFechaFin(evento.target.value)}
              className="mt-1.5 block w-full rounded-none border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-[#7d0b14] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button
          type="button"
          disabled={enviando}
          onClick={onCancelar}
          className="rounded-none border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
        >
          Cancelar edición
        </button>
        <button
          type="submit"
          disabled={enviando}
          className="rounded-none bg-[#7d0b14] px-4 py-2 text-xs font-semibold tracking-wide text-white hover:bg-[#5e080f] disabled:opacity-50"
        >
          {enviando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
