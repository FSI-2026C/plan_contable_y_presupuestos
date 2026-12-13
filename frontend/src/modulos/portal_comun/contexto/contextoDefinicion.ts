import { createContext } from 'react';
import type {
  CredencialesRequest,
  Empresa,
  PlanContable,
  Usuario,
} from '../api/sesion';

export interface ContextoSesionTipo {
  usuario: Usuario | null;
  empresas: Empresa[];
  empresaSeleccionada: Empresa | null;
  planes: PlanContable[];
  planSeleccionado: string | null;
  cargando: boolean;
  error: string | null;
  iniciarSesion: (credenciales: CredencialesRequest) => Promise<boolean>;
  cerrarSesion: () => Promise<void>;
  seleccionarEmpresa: (codigoEmpresa: string) => void;
  seleccionarPlan: (codigoPlan: string) => void;
  refrescarSesion: () => Promise<void>;
  invalidarSesion: () => void;
}

export const ContextoSesion = createContext<ContextoSesionTipo | undefined>(
  undefined,
);
