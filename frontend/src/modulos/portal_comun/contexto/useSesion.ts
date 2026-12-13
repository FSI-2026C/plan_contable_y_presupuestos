import { useContext } from 'react';
import { ContextoSesion, type ContextoSesionTipo } from './contextoDefinicion';

export function useSesion(): ContextoSesionTipo {
  const contexto = useContext(ContextoSesion);

  if (!contexto) {
    throw new Error('useSesion debe usarse dentro de un ProveedorSesion');
  }

  return contexto;
}
