import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from '../../portal_comun/api/sesion';

export type DimensionesCuenta = components['schemas']['DimensionesCuenta'];
export type HabilitarCentroInput =
  components['schemas']['HabilitarCentroRequest'];

export type ResultadoDimensiones =
  | { exito: true; dimensiones: DimensionesCuenta }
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

function resultadoError(
  status: number,
  error: unknown,
  porDefecto: string,
): ResultadoDimensiones {
  if (status === 401) {
    return {
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
    };
  }

  return {
    exito: false,
    mensaje: extraerMensajeError(error, porDefecto),
  };
}

/**
 * Consulta las dimensiones válidas para una cuenta en la fecha indicada.
 */
export async function consultarDimensionesCuenta(
  codigoEmpresa: string,
  idPlan: string,
  idCuenta: string,
  fechaOperacion: string,
  signal?: AbortSignal,
): Promise<ResultadoDimensiones> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/dimensiones/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_cuenta: idCuenta,
          },
          header: { 'X-Empresa-ID': codigoEmpresa },
          query: { fecha_operacion: fechaOperacion },
          cookie: { sessionid: '' },
        },
      },
    );

    if (response.ok && data) {
      return { exito: true, dimensiones: data };
    }

    return resultadoError(
      response.status,
      error,
      'No se pudieron consultar las dimensiones de la cuenta.',
    );
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    console.error('Error al consultar dimensiones de la cuenta:', error);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar las dimensiones.',
    };
  }
}

/**
 * Habilita un centro de costo para la cuenta en el contexto de la empresa.
 */
export async function habilitarCentroCuenta(
  codigoEmpresa: string,
  idPlan: string,
  idCuenta: string,
  datos: HabilitarCentroInput,
  signal?: AbortSignal,
): Promise<ResultadoDimensiones> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/cuentas/{id_cuenta}/dimensiones/',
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
          cookie: { sessionid: '' },
        },
        body: datos,
      },
    );

    if (response.ok && data) {
      return { exito: true, dimensiones: data };
    }

    return resultadoError(
      response.status,
      error,
      'No se pudo habilitar el centro para la cuenta.',
    );
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    console.error('Error al habilitar centro para la cuenta:', error);

    return {
      exito: false,
      mensaje: 'Error de conexión al habilitar el centro.',
    };
  }
}
