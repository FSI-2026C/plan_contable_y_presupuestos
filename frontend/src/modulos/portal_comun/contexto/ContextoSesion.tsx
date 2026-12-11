import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  cerrarSesion as apiCerrarSesion,
  consultarSesion,
  iniciarSesion as apiIniciarSesion,
  listarPlanesEmpresa,
  type CredencialesRequest,
  type Empresa,
  type PlanContable,
  type Usuario,
} from '../api/sesion';
import { ContextoSesion, type ContextoSesionTipo } from './contextoDefinicion';

const CLAVE_EMPRESA_SESION = 'portal_comun_empresa_activa';
const CLAVE_PLAN_SESION = 'portal_comun_plan_activo';

export function ProveedorSesion({ children }: { children: React.ReactNode }) {
  const [usuario, establecerUsuario] = useState<Usuario | null>(null);
  const [empresas, establecerEmpresas] = useState<Empresa[]>([]);
  const [empresaSeleccionada, establecerEmpresaSeleccionada] =
    useState<Empresa | null>(null);
  const [planes, establecerPlanes] = useState<PlanContable[]>([]);
  const [planSeleccionado, establecerPlanSeleccionado] = useState<
    string | null
  >(null);
  const [cargando, establecerCargando] = useState<boolean>(true);
  const [error, establecerError] = useState<string | null>(null);

  const invalidarSesion = useCallback(() => {
    establecerUsuario(null);
    establecerEmpresas([]);
    establecerEmpresaSeleccionada(null);
    establecerPlanes([]);
    establecerPlanSeleccionado(null);
    sessionStorage.removeItem(CLAVE_EMPRESA_SESION);
    sessionStorage.removeItem(CLAVE_PLAN_SESION);
    establecerError('La sesión venció. Inicie sesión nuevamente.');
  }, []);

  const sincronizarEmpresaGuardada = useCallback((listaEmpresas: Empresa[]) => {
    const guardada =
      typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem(CLAVE_EMPRESA_SESION)
        : null;

    if (guardada) {
      const coincidencia = listaEmpresas.find(
        (item) => item.codigo_empresa === guardada,
      );

      if (coincidencia) {
        establecerEmpresaSeleccionada(coincidencia);

        return;
      }
    }

    const primera = listaEmpresas[0];

    if (primera && listaEmpresas.length === 1) {
      establecerEmpresaSeleccionada(primera);

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(CLAVE_EMPRESA_SESION, primera.codigo_empresa);
      }
    } else {
      establecerEmpresaSeleccionada(null);
    }
  }, []);

  const refrescarSesion = useCallback(async () => {
    establecerCargando(true);
    establecerError(null);

    try {
      const resultado = await consultarSesion();

      if (resultado.autenticado) {
        establecerUsuario(resultado.sesion.usuario);
        establecerEmpresas(resultado.sesion.empresas);
        sincronizarEmpresaGuardada(resultado.sesion.empresas);

        establecerPlanSeleccionado(null);

        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(CLAVE_PLAN_SESION);
        }
      } else {
        establecerUsuario(null);
        establecerEmpresas([]);
        establecerEmpresaSeleccionada(null);
        establecerPlanSeleccionado(null);

        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(CLAVE_EMPRESA_SESION);
          sessionStorage.removeItem(CLAVE_PLAN_SESION);
        }

        if (resultado.mensaje) {
          establecerError(resultado.mensaje);
        }
      }
    } catch (err) {
      console.error('Error al actualizar contexto de sesión:', err);
      establecerError('No se pudo verificar la sesión.');
    } finally {
      establecerCargando(false);
    }
  }, [sincronizarEmpresaGuardada]);

  useEffect(() => {
    let montado = true;

    async function cargarInicial() {
      try {
        const resultado = await consultarSesion();

        if (!montado) {
          return;
        }

        if (resultado.autenticado) {
          establecerUsuario(resultado.sesion.usuario);
          establecerEmpresas(resultado.sesion.empresas);
          sincronizarEmpresaGuardada(resultado.sesion.empresas);

          establecerPlanSeleccionado(null);

          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(CLAVE_PLAN_SESION);
          }
        } else {
          establecerError(resultado.mensaje ?? null);
          establecerUsuario(null);
          establecerEmpresas([]);
          establecerEmpresaSeleccionada(null);
          establecerPlanSeleccionado(null);

          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(CLAVE_EMPRESA_SESION);
            sessionStorage.removeItem(CLAVE_PLAN_SESION);
          }
        }
      } catch (err) {
        if (montado) {
          console.error('Error al inicializar sesión:', err);
          establecerError('No se pudo verificar la sesión inicial.');
        }
      } finally {
        if (montado) {
          establecerCargando(false);
        }
      }
    }

    void cargarInicial();

    return () => {
      montado = false;
    };
  }, [sincronizarEmpresaGuardada]);

  const iniciarSesion = useCallback(
    async (credenciales: CredencialesRequest): Promise<boolean> => {
      establecerCargando(true);
      establecerError(null);

      const resultado = await apiIniciarSesion(credenciales);

      if (resultado.exito) {
        await refrescarSesion();

        return true;
      }

      establecerError(resultado.mensaje);
      establecerCargando(false);

      return false;
    },
    [refrescarSesion],
  );

  const cerrarSesion = useCallback(async (): Promise<void> => {
    establecerCargando(true);
    establecerError(null);

    try {
      const resultado = await apiCerrarSesion();

      if (!resultado.exito) {
        establecerError(resultado.mensaje);

        return;
      }

      establecerUsuario(null);
      establecerEmpresas([]);
      establecerEmpresaSeleccionada(null);
      establecerPlanes([]);
      establecerPlanSeleccionado(null);

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(CLAVE_EMPRESA_SESION);
        sessionStorage.removeItem(CLAVE_PLAN_SESION);
      }
    } catch (errorCierre) {
      console.error('Error al cerrar la sesion del portal:', errorCierre);
      establecerError('No se pudo cerrar la sesión. Inténtelo nuevamente.');
    } finally {
      establecerCargando(false);
    }
  }, []);

  const seleccionarEmpresa = useCallback(
    (codigoEmpresa: string) => {
      const encontrada = empresas.find(
        (item) => item.codigo_empresa === codigoEmpresa,
      );

      if (encontrada) {
        if (encontrada.codigo_empresa !== empresaSeleccionada?.codigo_empresa) {
          establecerPlanes([]);
          establecerPlanSeleccionado(null);

          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(CLAVE_PLAN_SESION);
          }
        }

        establecerEmpresaSeleccionada(encontrada);

        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(
            CLAVE_EMPRESA_SESION,
            encontrada.codigo_empresa,
          );
        }
      }
    },
    [empresas, empresaSeleccionada],
  );

  useEffect(() => {
    if (!usuario || !empresaSeleccionada) {
      return;
    }

    const controlador = new AbortController();

    async function cargarPlanes() {
      if (!empresaSeleccionada) {
        return;
      }

      try {
        const resultado = await listarPlanesEmpresa(
          empresaSeleccionada.codigo_empresa,
          controlador.signal,
        );

        if (controlador.signal.aborted) {
          return;
        }

        if (resultado.exito) {
          establecerPlanes(resultado.planes);

          if (resultado.planes.length === 1) {
            const unicoPlan = resultado.planes[0];

            if (unicoPlan) {
              establecerPlanSeleccionado(unicoPlan.codigo_plan);

              if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(
                  CLAVE_PLAN_SESION,
                  unicoPlan.codigo_plan,
                );
              }
            }
          }
        } else {
          establecerPlanes([]);
          establecerPlanSeleccionado(null);
          sessionStorage.removeItem(CLAVE_PLAN_SESION);

          if (resultado.sesionVencida) {
            invalidarSesion();
          } else {
            establecerError(resultado.mensaje);
          }
        }
      } catch (errorPlanes) {
        if (!controlador.signal.aborted) {
          console.error('Error al consultar planes:', errorPlanes);
          establecerError('No se pudieron consultar los planes activos.');
        }
      }
    }

    void cargarPlanes();

    return () => {
      controlador.abort();
    };
  }, [usuario, empresaSeleccionada, invalidarSesion]);

  const seleccionarPlan = useCallback((codigoPlan: string) => {
    establecerPlanSeleccionado(codigoPlan);

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(CLAVE_PLAN_SESION, codigoPlan);
    }
  }, []);

  const planesActivos = useMemo(
    () => (usuario && empresaSeleccionada ? planes : []),
    [usuario, empresaSeleccionada, planes],
  );

  const valor = useMemo<ContextoSesionTipo>(
    () => ({
      usuario,
      empresas,
      empresaSeleccionada,
      planes: planesActivos,
      planSeleccionado,
      cargando,
      error,
      iniciarSesion,
      cerrarSesion,
      seleccionarEmpresa,
      seleccionarPlan,
      refrescarSesion,
      invalidarSesion,
    }),
    [
      usuario,
      empresas,
      empresaSeleccionada,
      planesActivos,
      planSeleccionado,
      cargando,
      error,
      iniciarSesion,
      cerrarSesion,
      seleccionarEmpresa,
      seleccionarPlan,
      refrescarSesion,
      invalidarSesion,
    ],
  );

  return (
    <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>
  );
}
