import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from '../../portal_comun/api/sesion';

export type Presupuesto = components['schemas']['Presupuesto'];
export type CrearPresupuestoInput =
  components['schemas']['CrearPresupuestoRequest'];
export type MotivoAnulacionInput =
  components['schemas']['MotivoAnulacionRequest'];
export type EstadoPresupuesto = 'BOR' | 'APR' | 'ANU';

export interface FiltrosPresupuestos {
  anio?: number;
  estado_presupuesto?: EstadoPresupuesto;
}

export type ResultadoListaPresupuestos =
  | { exito: true; presupuestos: Presupuesto[] }
  | { exito: false; mensaje: string; sesionExpirada?: boolean };

export type ResultadoPresupuesto =
  | { exito: true; presupuesto: Presupuesto }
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
 * Lista los presupuestos del plan autorizado con filtros opcionales.
 */
export async function listarPresupuestosPlan(
  codigoEmpresa: string,
  idPlan: string,
  filtros: FiltrosPresupuestos = {},
  signal?: AbortSignal,
): Promise<ResultadoListaPresupuestos> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/',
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
      return { exito: true, presupuestos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudieron consultar los presupuestos.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar presupuestos:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar los presupuestos.',
    };
  }
}

/**
 * Consulta la cabecera completa de un presupuesto por su UUID.
 */
export async function consultarPresupuestoPlan(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  signal?: AbortSignal,
): Promise<ResultadoPresupuesto> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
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
      return { exito: true, presupuesto: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo consultar el detalle del presupuesto.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al consultar detalle de presupuesto:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar el detalle del presupuesto.',
    };
  }
}

/**
 * Registra una nueva cabecera de presupuesto en estado BOR.
 */
export async function crearPresupuestoPlan(
  codigoEmpresa: string,
  idPlan: string,
  datos: CrearPresupuestoInput,
  signal?: AbortSignal,
): Promise<ResultadoPresupuesto> {
  if (!datos.codigo_presupuesto.trim()) {
    return {
      exito: false,
      mensaje: 'El código del presupuesto es requerido.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/',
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
      return { exito: true, presupuesto: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo registrar el presupuesto.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear presupuesto:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al registrar el presupuesto.',
    };
  }
}

/**
 * Aprueba un presupuesto en estado BOR. No envía cuerpo en la solicitud.
 */
export async function aprobarPresupuestoPlan(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  signal?: AbortSignal,
): Promise<ResultadoPresupuesto> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/aprobar/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
          },
          header: {
            'X-Empresa-ID': codigoEmpresa,
            'X-CSRFToken': tokenCsrf,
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
      return { exito: true, presupuesto: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo aprobar el presupuesto.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al aprobar presupuesto:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al aprobar el presupuesto.',
    };
  }
}

/**
 * Anula un presupuesto aprobado (APR) con un motivo obligatorio.
 */
export async function anularPresupuestoPlan(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  motivo: string,
  signal?: AbortSignal,
): Promise<ResultadoPresupuesto> {
  const motivoLimpio = motivo.trim();

  if (!motivoLimpio) {
    return {
      exito: false,
      mensaje: 'El motivo de anulación es obligatorio.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/anular/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
          },
          header: {
            'X-Empresa-ID': codigoEmpresa,
            'X-CSRFToken': tokenCsrf,
          },
          cookie: {
            sessionid: '',
          },
        },
        body: { motivo: motivoLimpio },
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
      return { exito: true, presupuesto: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo anular el presupuesto.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al anular presupuesto:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al anular el presupuesto.',
    };
  }
}
