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
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Contexto de trabajo activo
            </span>
            <h2 className="text-xl font-bold text-slate-900">
              {empresaSeleccionada.razon_social}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Código de empresa:{' '}
              <span className="font-mono font-medium text-slate-700">
                {empresaSeleccionada.codigo_empresa}
              </span>{' '}
              | Plan activo:{' '}
              {planes.length > 1 ? (
                <select
                  aria-label="Plan activo"
                  value={planSeleccionado ?? ''}
                  onChange={(e) => seleccionarPlan(e.target.value)}
                  className="ml-1 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs text-slate-700"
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
                <span className="font-mono font-medium text-slate-700">
                  {planSeleccionado ?? 'Sin seleccionar'}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
              ● Sesión autorizada
            </span>
          </div>
        </div>
      </div>

      {mensajeValidacion && (
        <div
          role="status"
          className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800"
        >
          {mensajeValidacion}
        </div>
      )}

      {/* Grid de Módulos ERP */}
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          Módulos del Sistema ERP
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Seleccione el módulo al que desea ingresar conservando la identidad y
          empresa activa.
        </p>

        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {/* Módulo I */}
          <div className="flex flex-col justify-between rounded-xl border-2 border-[#7d0b14]/20 bg-white p-5 shadow-sm transition hover:border-[#7d0b14]">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#7d0b14]/10 px-2 py-0.5 text-xs font-bold text-[#7d0b14]">
                  Módulo I
                </span>
                <span className="text-xs font-medium text-emerald-600">
                  Disponible
                </span>
              </div>
              <h4 className="mt-3 text-lg font-bold text-slate-900">
                Estructura y Presupuestos
              </h4>
              <p className="mt-2 text-xs text-slate-600">
                Planes de cuentas empresariales, catálogo PCGE, centros de costo
                y formulación presupuestal.
              </p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() =>
                  void validarYAcceder('Módulo I', onAbrirModuloContable)
                }
                className="w-full rounded-lg bg-[#7d0b14] px-4 py-2 text-center text-xs font-semibold text-white shadow-sm hover:bg-[#650910] focus:outline-none focus:ring-2 focus:ring-[#7d0b14] disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo I'
                  ? 'Validando acceso…'
                  : 'Ingresar al Módulo I'}
              </button>
            </div>
          </div>

          {/* Módulo II */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  Módulo II
                </span>
                <span className="text-xs font-medium text-slate-500">
                  Integración ERP
                </span>
              </div>
              <h4 className="mt-3 text-lg font-bold text-slate-900">
                Comprobantes y Asientos
              </h4>
              <p className="mt-2 text-xs text-slate-600">
                Registro de transacciones y validación de asientos contables
                sobre las cuentas de la empresa.
              </p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() => void validarYAcceder('Módulo II')}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo II'
                  ? 'Validando acceso…'
                  : 'Validar acceso a Módulo II'}
              </button>
            </div>
          </div>

          {/* Módulo III */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  Módulo III
                </span>
                <span className="text-xs font-medium text-slate-500">
                  Integración ERP
                </span>
              </div>
              <h4 className="mt-3 text-lg font-bold text-slate-900">
                Tesorería y Moneda
              </h4>
              <p className="mt-2 text-xs text-slate-600">
                Flujos de efectivo y catálogo de monedas (PEN compartido para la
                formulación presupuestal).
              </p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                disabled={comprobandoModulo !== null}
                onClick={() => void validarYAcceder('Módulo III')}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50"
              >
                {comprobandoModulo === 'Módulo III'
                  ? 'Validando acceso…'
                  : 'Validar acceso a Módulo III'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
        <span className="font-semibold text-slate-700">
          Garantía de seguridad:
        </span>{' '}
        Los botones validan la autorización en el endpoint común{' '}
        <code className="font-mono text-slate-700">/api/comun/v1/acceso/</code>{' '}
        antes de permitir operaciones contables para el usuario{' '}
        <span className="font-medium text-slate-800">
          {usuario?.nombre_usuario}
        </span>
        .
      </div>
    </div>
  );
}
