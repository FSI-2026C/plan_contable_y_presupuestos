import { useState } from 'react';
import { Inicio as ModuloContableInicio } from '../../estructura_contable/paginas/Inicio';
import { BarraSuperior } from '../componentes/BarraSuperior';
import { InicioSesion } from '../componentes/InicioSesion';
import { LanzadorModulos } from '../componentes/LanzadorModulos';
import { SelectorEmpresa } from '../componentes/SelectorEmpresa';
import { GestionAsignaciones } from '../componentes/administracion/GestionAsignaciones';
import { GestionEmpresas } from '../componentes/administracion/GestionEmpresas';
import { GestionUsuarios } from '../componentes/administracion/GestionUsuarios';
import { ProveedorSesion } from '../contexto/ContextoSesion';
import { useSesion } from '../contexto/useSesion';

type PestanaActiva = 'modulos' | 'empresas' | 'usuarios' | 'asignaciones';

function ContenidoPortal() {
  const { usuario, cargando, empresaSeleccionada } = useSesion();
  const [pestana, establecerPestana] = useState<PestanaActiva>('modulos');
  const [dentroModuloContable, establecerDentroModuloContable] =
    useState(false);

  if (cargando && !usuario) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7] px-4">
        <div className="rounded-none border border-slate-200 border-t-2 border-t-[#7d0b14] bg-white px-6 py-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Cargando sesión del portal…
          </p>
        </div>
      </div>
    );
  }

  if (!usuario) {
    return <InicioSesion />;
  }

  const esAdministrador = usuario.rol_usuario === 'ADM';
  const pestanaVisible = esAdministrador ? pestana : 'modulos';

  if (dentroModuloContable) {
    return (
      <div className="min-h-screen bg-[#f4f5f7]">
        <BarraSuperior />
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center px-4 py-2.5 sm:px-6">
            <button
              type="button"
              onClick={() => establecerDentroModuloContable(false)}
              className="inline-flex items-center gap-2 rounded-none border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#7d0b14] hover:border-[#7d0b14] hover:bg-[#7d0b14]/[0.04]"
            >
              <span>←</span>
              <span>Volver al portal principal</span>
            </button>
          </div>
        </div>
        <ModuloContableInicio />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7]">
      <BarraSuperior />

      {/* Pestañas de navegación */}
      {esAdministrador && (
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <nav className="-mb-px flex flex-wrap gap-x-6 gap-y-1">
              <button
                type="button"
                onClick={() => establecerPestana('modulos')}
                className={`border-b-2 py-3.5 text-[11px] font-bold uppercase tracking-wider ${
                  pestana === 'modulos'
                    ? 'border-[#7d0b14] text-[#7d0b14]'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                Módulos ERP
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('empresas')}
                className={`border-b-2 py-3.5 text-[11px] font-bold uppercase tracking-wider ${
                  pestana === 'empresas'
                    ? 'border-[#7d0b14] text-[#7d0b14]'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                Empresas (ADM)
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('usuarios')}
                className={`border-b-2 py-3.5 text-[11px] font-bold uppercase tracking-wider ${
                  pestana === 'usuarios'
                    ? 'border-[#7d0b14] text-[#7d0b14]'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                Usuarios (ADM)
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('asignaciones')}
                className={`border-b-2 py-3.5 text-[11px] font-bold uppercase tracking-wider ${
                  pestana === 'asignaciones'
                    ? 'border-[#7d0b14] text-[#7d0b14]'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                Asignaciones (ADM)
              </button>
            </nav>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Contenido según pestaña */}
        {pestanaVisible === 'modulos' && (
          <>
            {!empresaSeleccionada ? (
              <SelectorEmpresa />
            ) : (
              <LanzadorModulos
                onAbrirModuloContable={() =>
                  establecerDentroModuloContable(true)
                }
              />
            )}
          </>
        )}

        {esAdministrador && pestanaVisible === 'empresas' && (
          <GestionEmpresas />
        )}
        {esAdministrador && pestanaVisible === 'usuarios' && (
          <GestionUsuarios />
        )}
        {esAdministrador && pestanaVisible === 'asignaciones' && (
          <GestionAsignaciones />
        )}
      </main>
    </div>
  );
}

export function Portal() {
  return (
    <ProveedorSesion>
      <ContenidoPortal />
    </ProveedorSesion>
  );
}
