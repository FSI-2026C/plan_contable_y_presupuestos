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
        <p className="mb-2 font-medium text-[#7d0b14]">Grupo 01C · Módulo I</p>
        <h1 className="text-3xl font-bold">Plan contable y presupuestos</h1>
        <p className="mt-4 text-slate-600">
          Base inicial del proyecto. Las funciones contables se incorporarán en
          las siguientes entregas.
        </p>
        <p
          role="status"
          className="mt-8 rounded-lg border border-slate-200 bg-white p-4"
        >
          {mensajes[estado]}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#7d0b14]">
            Grupo 01C · Módulo I
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Estructura y Presupuestos
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => establecerSeccion('centros')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'centros'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Centros de costo
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('cuentas')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'cuentas'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Plan de cuentas
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('presupuestos')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'presupuestos'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Presupuestos
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('ejecucion')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'ejecucion'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Ejecución
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('dimensiones')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'dimensiones'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Habilitaciones
          </button>
          <button
            type="button"
            onClick={() => establecerSeccion('estado')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              seccion === 'estado'
                ? 'bg-[#7d0b14] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Estado del módulo
          </button>
        </div>
      </div>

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
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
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
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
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
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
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
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            No hay un plan contable activo seleccionado para esta empresa.
          </p>
        ))}

      {seccion === 'estado' && (
        <p
          role="status"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700"
        >
          {mensajes[estado]}
        </p>
      )}
    </main>
  );
}
