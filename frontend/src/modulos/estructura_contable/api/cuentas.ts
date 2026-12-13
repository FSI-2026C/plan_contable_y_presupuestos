import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';

export type CuentaConsulta = components['schemas']['CuentaConsulta'];
export type PaginaCuentas = components['schemas']['PaginaCuentas'];

export interface FiltrosCuentas {
  buscar?: string;
  estado_registro?: 'A' | 'I';
  imputable?: boolean;
  pagina?: number;
  tamano_pagina?: number;
}

export type ResultadoListaCuentas =
  | { exito: true; pagina: PaginaCuentas }
  | { exito: false; mensaje: string; sesionExpirada?: boolean };

export type ResultadoDetalleCuenta =
  | { exito: true; cuenta: CuentaConsulta }
  | { exito: false; mensaje: string; sesionExpirada?: boolean };

function extraerMensajeError(error: unknown, porDefecto: string): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const detalle = error.error;

    if (
      detalle &&
      typeof detalle === 'object' &&
      'mensaje' in detalle &&
      typeof detalle.mensaje === 'string' &&
      detalle.mensaje
    ) {
      return detalle.mensaje;
    }
  }

  return porDefecto;
}

/**
 * Consulta la página solicitada del plan de cuentas autorizado.
 */
export async function listarCuentasPlan(
  codigoEmpresa: string,
  idPlan: string,
  filtros: FiltrosCuentas = {},
  signal?: AbortSignal,
): Promise<ResultadoListaCuentas> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
          },
          header: {
            'X-Empresa-ID': codigoEmpresa,
          },
          query: filtros,
          cookie: {
            sessionid: '',
          },
        },
      },
    );

    if (response.status === 401) {
      return {
        exito: false,
        sesionExpirada: true,
        mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      };
    }

    if (response.ok && data) {
      return { exito: true, pagina: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo consultar el listado de cuentas.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar cuentas del plan:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar las cuentas.',
    };
  }
}

/**
 * Consulta el detalle completo de una cuenta contable por UUID.
 */
export async function consultarCuentaPlan(
  codigoEmpresa: string,
  idPlan: string,
  idCuenta: string,
  signal?: AbortSignal,
): Promise<ResultadoDetalleCuenta> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_cuenta: idCuenta,
          },
          header: {
            'X-Empresa-ID': codigoEmpresa,
          },
          cookie: {
            sessionid: '',
          },
        },
      },
    );

    if (response.status === 401) {
      return {
        exito: false,
        sesionExpirada: true,
        mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      };
    }

    if (response.ok && data) {
      return { exito: true, cuenta: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo consultar el detalle de la cuenta.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al consultar detalle de cuenta:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar el detalle de la cuenta.',
    };
  }
}
