import { useContext, useEffect, useState } from 'react';
import { ContextoSesion } from '../../portal_comun/contexto/contextoDefinicion';
import { consultarEstado } from '../api/estado';
import { CentrosCosto } from './CentrosCosto';
import { CuentasContables } from './CuentasContables';
import { EjecucionPresupuestal } from './EjecucionPresupuestal';
import { HabilitacionesCuentaCentro } from './HabilitacionesCuentaCentro';
import { Presupuestos } from './Presupuestos';

type EstadoPantalla = 'cargando' | 'disponible' | 'no_disponible';

const mensajes: Record<EstadoPantalla, string> = {
  cargando: 'Comprobando conexión con el servidor…',
  disponible: 'Backend y base de datos disponibles.',
  no_disponible:
    'No se pudo verificar la conexión. Revisa que los servicios estén iniciados.',
};

export function Inicio() {
  const sesion = useContext(ContextoSesion);
  const [estado, establecerEstado] = useState<EstadoPantalla>('cargando');
  const [seccion, establecerSeccion] = useState<
    | 'centros'
    | 'cuentas'
    | 'dimensiones'
    | 'presupuestos'
    | 'ejecucion'
    | 'estado'
  >('centros');

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarConexion() {
      try {
        const resultado = await consultarEstado(controlador.signal);

        if (!controlador.signal.aborted) {
          establecerEstado(resultado.estado);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error('Failed to initialize connection status', error);
          establecerEstado('no_disponible');
        }
      }
    }

    void comprobarConexion();

    return () => controlador.abort();
  }, []);

  const empresa = sesion?.empresaSeleccionada ?? null;
  const planActivo =
    sesion?.planes.find((p) => p.codigo_plan === sesion.planSeleccionado) ??
    null;
  const esAdministrador = sesion?.usuario?.rol_usuario === 'ADM';

  if (!empresa) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
            Grupo 01C · Módulo I
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Plan contable y presupuestos
          </h1>
          <p className="mt-4 text-sm text-slate-600">
            Base inicial del proyecto. Las funciones contables se incorporarán
            en las siguientes entregas.
          </p>
          <p
            role="status"
            className="mt-8 rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-slate-50/70 px-4 py-3 text-sm text-slate-700"
          >
            {mensajes[estado]}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7d0b14]">
              Grupo 01C · Módulo I
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Estructura y Presupuestos
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:justify-end">
            <div className="border-l-2 border-slate-200 pl-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Empresa activa
              </p>
              <p className="mt-0.5 font-medium text-slate-800">
                <span className="font-mono font-semibold text-slate-900">
                  {empresa.codigo_empresa}
                </span>{' '}
                · {empresa.razon_social}
              </p>
            </div>

            <div className="border-l-2 border-slate-200 pl-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Plan contable
              </p>
              <p className="mt-0.5 font-mono font-semibold text-slate-900">
                {planActivo ? planActivo.codigo_plan : 'Sin plan activo'}
              </p>
            </div>
          </div>
        </div>

        <nav
          aria-label="Secciones de Estructura y Presupuestos"
          className="flex flex-wrap items-stretch border-b border-slate-200 bg-slate-50/70 px-3"
        >
          <button
            type="button"
            onClick={() => establecerSeccion('centros')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'centros'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Centros de costo
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('cuentas')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'cuentas'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Plan de cuentas
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('presupuestos')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'presupuestos'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Presupuestos
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('ejecucion')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'ejecucion'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Ejecución
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('dimensiones')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'dimensiones'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Habilitaciones
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('estado')}
            className={`-mb-px rounded-none border-b-2 px-4 py-3 text-xs font-semibold tracking-wide transition-colors ${
              seccion === 'estado'
                ? 'border-[#7d0b14] bg-[#7d0b14]/[0.04] text-[#7d0b14]'
                : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            Estado del módulo
          </button>
        </nav>
      </header>

      {seccion === 'centros' && (
        <CentrosCosto
          codigoEmpresa={empresa.codigo_empresa}
          razonSocial={empresa.razon_social}
          esAdministrador={esAdministrador}
          onSesionExpirada={sesion?.invalidarSesion}
        />
      )}

      {seccion === 'cuentas' &&
        (planActivo ? (
          <CuentasContables
            codigoEmpresa={empresa.codigo_empresa}
            razonSocial={empresa.razon_social}
            idPlan={planActivo.id_plan}
            codigoPlan={planActivo.codigo_plan}
            onSesionExpirada={() => {
              void sesion?.refrescarSesion();
            }}
          />
        ) : (
          <p className="rounded-none border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            No hay un plan contable activo seleccionado para esta empresa.
          </p>
        ))}

      {seccion === 'presupuestos' &&
        (planActivo ? (
          <Presupuestos
            codigoEmpresa={empresa.codigo_empresa}
            razonSocial={empresa.razon_social}
            idPlan={planActivo.id_plan}
            codigoPlan={planActivo.codigo_plan}
            onSesionExpirada={() => {
              void sesion?.refrescarSesion();
            }}
          />
        ) : (
          <p className="rounded-none border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            No hay un plan contable activo seleccionado para esta empresa.
          </p>
        ))}

      {seccion === 'ejecucion' &&
        (planActivo ? (
          <EjecucionPresupuestal
            codigoEmpresa={empresa.codigo_empresa}
            razonSocial={empresa.razon_social}
            idPlan={planActivo.id_plan}
            codigoPlan={planActivo.codigo_plan}
            onSesionExpirada={() => {
              void sesion?.refrescarSesion();
            }}
          />
        ) : (
          <p className="rounded-none border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            No hay un plan contable activo seleccionado para esta empresa.
          </p>
        ))}

      {seccion === 'dimensiones' &&
        (planActivo ? (
          <HabilitacionesCuentaCentro
            codigoEmpresa={empresa.codigo_empresa}
            razonSocial={empresa.razon_social}
            idPlan={planActivo.id_plan}
            codigoPlan={planActivo.codigo_plan}
            onSesionExpirada={sesion?.refrescarSesion}
          />
        ) : (
          <p className="rounded-none border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            No hay un plan contable activo seleccionado para esta empresa.
          </p>
        ))}

      {seccion === 'estado' && (
        <p
          role="status"
          className="rounded-none border border-slate-200 border-l-4 border-l-[#7d0b14] bg-white px-4 py-3.5 text-sm text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          {mensajes[estado]}
        </p>
      )}
    </main>
  );
}
