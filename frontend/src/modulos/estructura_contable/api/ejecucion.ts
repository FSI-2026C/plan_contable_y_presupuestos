import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';

export type EjecucionMensual = components['schemas']['EjecucionMensual'];

export interface ParametrosEjecucionMensual {
  id_cuenta: string;
  codigo_centro: string;
  anio: number;
  mes: number;
}

export type ResultadoEjecucionMensual =
  | { exito: true; datos: EjecucionMensual }
  | {
      exito: false;
      codigo?: string;
      mensaje: string;
      sesionExpirada?: boolean;
    };

function extraerErrorPortal(
  error: unknown,
  porDefecto: string,
): { codigo?: string; mensaje: string } {
  if (error && typeof error === 'object' && 'error' in error) {
    const detalle = error.error;

    if (detalle && typeof detalle === 'object') {
      const codigo =
        'codigo' in detalle && typeof detalle.codigo === 'string'
          ? detalle.codigo
          : undefined;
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
          return {
            codigo,
            mensaje: `${mensajeBase} (${entradas.join('; ')})`,
          };
        }
      }

      return { codigo, mensaje: mensajeBase };
    }
  }

  return { mensaje: porDefecto };
}

/**
 * Consulta el comparativo mensual entre presupuesto aprobado y ejecución neta.
 */
export async function consultarEjecucionMensual(
  codigoEmpresa: string,
  idPlan: string,
  parametros: ParametrosEjecucionMensual,
  signal?: AbortSignal,
): Promise<ResultadoEjecucionMensual> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/ejecucion-mensual/',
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
          query: parametros,
          cookie: {
            sessionid: '',
          },
        },
      },
    );

    if (response.status === 401) {
      return {
        exito: false,
        codigo: 'SESION_REQUERIDA',
        sesionExpirada: true,
        mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      };
    }

    if (response.ok && data) {
      return { exito: true, datos: data };
    }

    const detalle = extraerErrorPortal(
      error,
      'No se pudo consultar la ejecución mensual.',
    );

    return {
      exito: false,
      codigo: detalle.codigo,
      mensaje: detalle.mensaje,
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al consultar ejecución mensual:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar la ejecución mensual.',
    };
  }
}
