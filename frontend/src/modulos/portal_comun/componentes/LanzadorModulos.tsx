import { useState } from 'react';
import { validarAccesoEmpresa } from '../api/sesion';
import { useSesion } from '../contexto/useSesion';

export interface LanzadorModulosProps {
  onAbrirModuloContable: () => void;
}

export function LanzadorModulos({
  onAbrirModuloContable,
}: LanzadorModulosProps) {
  const {
    empresaSeleccionada,
    planes,
    planSeleccionado,
    seleccionarPlan,
    usuario,
    invalidarSesion,
  } = useSesion();
  const [comprobandoModulo, establecerComprobandoModulo] = useState<
    string | null
  >(null);
  const [mensajeValidacion, establecerMensajeValidacion] = useState<
    string | null
  >(null);

  if (!empresaSeleccionada) {
    return null;
  }

  const validarYAcceder = async (nombreModulo: string, accion?: () => void) => {
    establecerComprobandoModulo(nombreModulo);
    establecerMensajeValidacion(null);

    const resultado = await validarAccesoEmpresa(
      empresaSeleccionada.codigo_empresa,
    );

    establecerComprobandoModulo(null);

    if (resultado.autorizado) {
      if (accion) {
        accion();
      } else {
        establecerMensajeValidacion(
          `Acceso validado para ${nombreModulo} en la empresa ${empresaSeleccionada.codigo_empresa}. Módulo externo listo para integración.`,
        );
      }
    } else {
      if (resultado.sesionVencida) {
        invalidarSesion();

        return;
      }

      establecerMensajeValidacion(
        `Acceso denegado para ${nombreModulo}: ${resultado.mensaje}`,
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Contexto Activo */}
      <div className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7d0b14]">
              Contexto de trabajo activo
            </span>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              {empresaSeleccionada.razon_social}
            </h2>
          </div>
          <div className="flex items-center">
            <span className="inline-flex items-center gap-2 rounded-none border border-emerald-300 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              <span
                className="h-2 w-2 rounded-full bg-emerald-600"
                aria-hidden="true"
              />
              Sesión autorizada
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Código de empresa:
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {empresaSeleccionada.codigo_empresa}
            </span>
          </div>
          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-slate-200 sm:inline-block"
          />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Plan activo:
            </span>
            {planes.length > 1 ? (
              <select
                aria-label="Plan activo"
                value={planSeleccionado ?? ''}
                onChange={(e) => seleccionarPlan(e.target.value)}
                className="rounded-none border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-medium text-slate-800 focus:border-[#7d0b14] focus:outline-none"
              >
                <option value="" disabled>
                  Seleccione un plan
                </option>
                {planes.map((plan) => (
                  <option key={plan.id_plan} value={plan.codigo_plan}>
                    {plan.codigo_plan} - {plan.nombre_plan}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {planSeleccionado ?? 'Sin seleccionar'}
              </span>
            )}
          </div>
        </div>
      </div>

      {mensajeValidacion && (
        <div
          role="status"
          className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-xs"
        >
          {mensajeValidacion}
        </div>
      )}

      {/* Grid de Módulos ERP */}
      <div>
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold tracking-tight text-slate-900">
            Módulos del Sistema ERP
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Seleccione el módulo al que desea ingresar conservando la identidad
            y empresa activa.
          </p>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {/* Módulo I */}
          <div className="flex flex-col justify-between rounded-none border border-slate-200 border-t-[3px] border-t-[#7d0b14] bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-none border border-[#7d0b14]/25 bg-[#7d0b14]/[0.06] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#7d0b14]">
                  Módulo I
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-none border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-600"
                    aria-hidden="true"
                  />
                  Disponible
                </span>
              </div>
              <h4 className="mt-4 text-base font-bold tracking-tight text-slate-900">
                Estructura y Presupuestos
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Planes de cuentas empresariales, catálogo PCGE, centros de costo
                y formulación presupuestal.
              </p>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() =>
                  void validarYAcceder('Módulo I', onAbrirModuloContable)
                }
                className="w-full rounded-none bg-[#7d0b14] px-4 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5e080f] focus:outline-none focus:ring-2 focus:ring-[#7d0b14] focus:ring-offset-1 disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo I'
                  ? 'Validando acceso…'
                  : 'Ingresar al Módulo I'}
              </button>
            </div>
          </div>

          {/* Módulo II */}
          <div className="flex flex-col justify-between rounded-none border border-slate-200 border-t-2 border-t-slate-400 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-none border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Módulo II
                </span>
                <span className="rounded-none border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Integración ERP
                </span>
              </div>
              <h4 className="mt-4 text-base font-bold tracking-tight text-slate-900">
                Comprobantes y Asientos
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Registro de transacciones y validación de asientos contables
                sobre las cuentas de la empresa.
              </p>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() => void validarYAcceder('Módulo II')}
                className="w-full rounded-none border border-slate-300 bg-white px-4 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1 disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo II'
                  ? 'Validando acceso…'
                  : 'Validar acceso a Módulo II'}
              </button>
            </div>
          </div>

          {/* Módulo III */}
          <div className="flex flex-col justify-between rounded-none border border-slate-200 border-t-2 border-t-slate-400 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-none border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Módulo III
                </span>
                <span className="rounded-none border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Integración ERP
                </span>
              </div>
              <h4 className="mt-4 text-base font-bold tracking-tight text-slate-900">
                Tesorería y Moneda
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Flujos de efectivo y catálogo de monedas (PEN compartido para la
                formulación presupuestal).
              </p>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() => void validarYAcceder('Módulo III')}
                className="w-full rounded-none border border-slate-300 bg-white px-4 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1 disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo III'
                  ? 'Validando acceso…'
                  : 'Validar acceso a Módulo III'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-none border border-slate-200 border-l-2 border-l-slate-400 bg-white px-4 py-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">
          Garantía de seguridad:
        </span>{' '}
        Los botones validan la autorización en el endpoint común{' '}
        <code className="border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
          /api/comun/v1/acceso/
        </code>{' '}
        antes de permitir operaciones contables para el usuario{' '}
        <span className="font-semibold text-slate-900">
          {usuario?.nombre_usuario}
        </span>
        .
      </div>
    </div>
  );
}
