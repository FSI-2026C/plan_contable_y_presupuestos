import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from '../../portal_comun/api/sesion';

export type CentroCosto = components['schemas']['CentroCostoSalida'];
export type CentroCostoInput = components['schemas']['CentroCostoRequest'];
export type CentroCostoPatchInput =
  components['schemas']['PatchedCentroCostoPatchRequest'];

export type ResultadoListaCentros =
  | { exito: true; datos: CentroCosto[] }
  | { exito: false; mensaje: string; sesionExpirada?: boolean };

export type ResultadoCentro =
  | { exito: true; dato: CentroCosto }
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
 * Lista todos los centros de costo (activos e inactivos) de una empresa.
 */
export async function listarCentrosCosto(
  codigoEmpresa: string,
  signal?: AbortSignal,
): Promise<ResultadoListaCentros> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/centros-costo/',
      {
        signal,
        params: {
          path: { codigo_empresa: codigoEmpresa },
          header: { 'X-Empresa-ID': codigoEmpresa },
          cookie: { sessionid: '' },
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
      return { exito: true, datos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudieron consultar los centros de costo.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar centros de costo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar los centros de costo.',
    };
  }
}

/**
 * Consulta el detalle de un centro de costo específico.
 */
export async function consultarCentroCosto(
  codigoEmpresa: string,
  codigoCentro: string,
  signal?: AbortSignal,
): Promise<ResultadoCentro> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/centros-costo/{codigo_centro}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            codigo_centro: codigoCentro,
          },
          header: { 'X-Empresa-ID': codigoEmpresa },
          cookie: { sessionid: '' },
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
      return { exito: true, dato: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo consultar el centro de costo.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al consultar centro de costo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar el centro de costo.',
    };
  }
}

/**
 * Crea un nuevo centro de costo para la empresa seleccionada.
 */
export async function crearCentroCosto(
  codigoEmpresa: string,
  datos: CentroCostoInput,
  signal?: AbortSignal,
): Promise<ResultadoCentro> {
  if (!datos.codigo_centro.trim() || !datos.nombre_centro.trim()) {
    return {
      exito: false,
      mensaje: 'El código y el nombre del centro son requeridos.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/centros-costo/',
      {
        signal,
        params: {
          path: { codigo_empresa: codigoEmpresa },
          header: {
            'X-Empresa-ID': codigoEmpresa,
            'X-CSRFToken': tokenCsrf,
          },
          cookie: { sessionid: '' },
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
      return { exito: true, dato: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo crear el centro de costo.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear centro de costo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al crear el centro de costo.',
    };
  }
}

/**
 * Actualiza los campos o el estado de un centro de costo existente.
 */
export async function actualizarCentroCosto(
  codigoEmpresa: string,
  codigoCentro: string,
  datos: CentroCostoPatchInput,
  signal?: AbortSignal,
): Promise<ResultadoCentro> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.PATCH(
      '/api/v1/empresas/{codigo_empresa}/centros-costo/{codigo_centro}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            codigo_centro: codigoCentro,
          },
          header: {
            'X-Empresa-ID': codigoEmpresa,
            'X-CSRFToken': tokenCsrf,
          },
          cookie: { sessionid: '' },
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
      return { exito: true, dato: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo actualizar el centro de costo.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al actualizar centro de costo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al actualizar el centro de costo.',
    };
  }
}
