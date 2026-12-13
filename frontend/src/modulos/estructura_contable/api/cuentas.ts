import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from '../../portal_comun/api/sesion';

export type CuentaConsulta = components['schemas']['CuentaConsulta'];
export type PaginaCuentas = components['schemas']['PaginaCuentas'];
export type CrearCuentaInput = components['schemas']['CrearCuentaRequest'];
export type EditarCuentaInput =
  components['schemas']['PatchedEditarCuentaRequest'];
export type NodoPcge = components['schemas']['NodoPcge'];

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

export type ResultadoCatalogoPcge =
  | { exito: true; nodos: NodoPcge[] }
  | { exito: false; mensaje: string; sesionExpirada?: boolean };

function extraerMensajeError(error: unknown, porDefecto: string): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const detalle = error.error;

    if (detalle && typeof detalle === 'object') {
      const mensajeBase =
        'mensaje' in detalle &&
        typeof detalle.mensaje === 'string' &&
        detalle.mensaje
          ? detalle.mensaje
          : porDefecto;

      if (
        'campos' in detalle &&
        detalle.campos &&
        typeof detalle.campos === 'object'
      ) {
        const entradas = Object.entries(detalle.campos)
          .map(([campo, valor]) => {
            const texto = Array.isArray(valor)
              ? valor.join(', ')
              : String(valor);

            return `${campo}: ${texto}`;
          })
          .filter(Boolean);

        if (entradas.length > 0) {
          return `${mensajeBase} (${entradas.join('; ')})`;
        }
      }

      return mensajeBase;
    }
  }

  return porDefecto;
}

async function obtenerTokenCsrf(signal?: AbortSignal): Promise<string> {
  return obtenerCookie('csrftoken') ?? (await prepararCsrf(signal)) ?? '';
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

/**
 * Consulta el catálogo de referencias PCGE disponibles para el alta.
 */
export async function listarCatalogoPcge(
  signal?: AbortSignal,
): Promise<ResultadoCatalogoPcge> {
  try {
    const { data, response, error } = await cliente.GET('/api/v1/pcge/', {
      signal,
      params: {
        cookie: {
          sessionid: '',
        },
      },
    });

    if (response.status === 401) {
      return {
        exito: false,
        sesionExpirada: true,
        mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      };
    }

    if (response.ok && data) {
      return { exito: true, nodos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo consultar el catálogo PCGE.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar catálogo PCGE:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar el catálogo PCGE.',
    };
  }
}

/**
 * Crea una nueva cuenta contable dentro del plan autorizado.
 */
export async function crearCuentaPlan(
  codigoEmpresa: string,
  idPlan: string,
  datos: CrearCuentaInput,
  signal?: AbortSignal,
): Promise<ResultadoDetalleCuenta> {
  if (!datos.codigo_cuenta.trim() || !datos.nombre_cuenta.trim()) {
    return {
      exito: false,
      mensaje: 'El código y el nombre de la cuenta son requeridos.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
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
            'X-CSRFToken': tokenCsrf,
          },
          cookie: {
            sessionid: '',
          },
        },
        body: datos,
      },
    );

    if (response.status === 401) {
      return {
        exito: false,
        sesionExpirada: true,
        mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      };
    }

    if ((response.status === 201 || response.ok) && data) {
      return { exito: true, cuenta: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo registrar la cuenta.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear cuenta contable:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al registrar la cuenta.',
    };
  }
}

/**
 * Modifica los campos permitidos de una cuenta del plan autorizado.
 */
export async function modificarCuentaPlan(
  codigoEmpresa: string,
  idPlan: string,
  idCuenta: string,
  datos: EditarCuentaInput,
  signal?: AbortSignal,
): Promise<ResultadoDetalleCuenta> {
  if (datos.nombre_cuenta !== undefined && !datos.nombre_cuenta.trim()) {
    return {
      exito: false,
      mensaje: 'El nombre de la cuenta es requerido.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.PATCH(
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
            'X-CSRFToken': tokenCsrf,
          },
          cookie: {
            sessionid: '',
          },
        },
        body: datos,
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
      mensaje: extraerMensajeError(error, 'No se pudo modificar la cuenta.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al modificar cuenta contable:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al modificar la cuenta.',
    };
  }
}
