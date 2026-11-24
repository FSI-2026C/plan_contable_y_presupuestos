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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-600">
          Cargando sesión del portal…
        </p>
      </div>
    );
  }

  if (!usuario) {
    return <InicioSesion />;
  }

  const esAdministrador = usuario.rol_usuario === 'ADM';

  if (dentroModuloContable) {
    return (
      <div className="min-h-screen bg-slate-50">
        <BarraSuperior />
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => establecerDentroModuloContable(false)}
            className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#7d0b14] hover:underline"
          >
            <span>←</span>
            <span>Volver al portal principal</span>
          </button>
        </div>
        <ModuloContableInicio />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <BarraSuperior />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Pestañas de navegación */}
        {esAdministrador && (
          <div className="mb-6 border-b border-slate-200">
            <nav className="-mb-px flex space-x-6">
              <button
                type="button"
                onClick={() => establecerPestana('modulos')}
                className={`pb-3 text-xs font-semibold ${
                  pestana === 'modulos'
                    ? 'border-b-2 border-[#7d0b14] text-[#7d0b14]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Módulos ERP
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('empresas')}
                className={`pb-3 text-xs font-semibold ${
                  pestana === 'empresas'
                    ? 'border-b-2 border-[#7d0b14] text-[#7d0b14]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Empresas (ADM)
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('usuarios')}
                className={`pb-3 text-xs font-semibold ${
                  pestana === 'usuarios'
                    ? 'border-b-2 border-[#7d0b14] text-[#7d0b14]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Usuarios (ADM)
              </button>
              <button
                type="button"
                onClick={() => establecerPestana('asignaciones')}
                className={`pb-3 text-xs font-semibold ${
                  pestana === 'asignaciones'
                    ? 'border-b-2 border-[#7d0b14] text-[#7d0b14]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Asignaciones (ADM)
              </button>
            </nav>
          </div>
        )}

        {/* Contenido según pestaña */}
        {pestana === 'modulos' && (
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

        {esAdministrador && pestana !== 'modulos' && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900"
          >
            Demostración: los cambios de administración son simulados, no se
            guardan en el servidor y se pierden al recargar la página.
          </p>
        )}

        {esAdministrador && pestana === 'empresas' && <GestionEmpresas />}
        {esAdministrador && pestana === 'usuarios' && <GestionUsuarios />}
        {esAdministrador && pestana === 'asignaciones' && (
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
