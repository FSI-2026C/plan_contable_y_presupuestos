import { cliente } from '../../../compartido/api/cliente';
import type { components, operations } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from '../../portal_comun/api/sesion';

export type TechoSalida = components['schemas']['TechoSalida'];
export type CrearTechoInput = components['schemas']['CrearTechoRequest'];
export type EditarTechoInput =
  components['schemas']['PatchedEditarTechoRequest'];
export type AsignacionSalida = components['schemas']['AsignacionSalida'];
export type GuardarAsignacionInput =
  components['schemas']['GuardarAsignacionRequest'];
export type MesPresupuesto =
  operations['guardar_asignacion_mensual']['parameters']['path']['mes'];

export type ResultadoListaTechos =
  | { exito: true; techos: TechoSalida[] }
  | {
      exito: false;
      mensaje: string;
      codigo?: string;
      sesionExpirada?: boolean;
    };

export type ResultadoTecho =
  | { exito: true; techo: TechoSalida }
  | {
      exito: false;
      mensaje: string;
      codigo?: string;
      sesionExpirada?: boolean;
    };

export type ResultadoListaAsignaciones =
  | { exito: true; asignaciones: AsignacionSalida[] }
  | {
      exito: false;
      mensaje: string;
      codigo?: string;
      sesionExpirada?: boolean;
    };

export type ResultadoAsignacion =
  | { exito: true; asignacion: AsignacionSalida }
  | {
      exito: false;
      mensaje: string;
      codigo?: string;
      sesionExpirada?: boolean;
    };

function extraerError(
  error: unknown,
  porDefecto: string,
): { mensaje: string; codigo?: string } {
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
          return { codigo, mensaje: `${mensajeBase} (${entradas.join('; ')})` };
        }
      }

      return { codigo, mensaje: mensajeBase };
    }
  }

  return { mensaje: porDefecto };
}

async function obtenerTokenCsrf(signal?: AbortSignal): Promise<string> {
  return obtenerCookie('csrftoken') ?? (await prepararCsrf(signal)) ?? '';
}

/**
 * Lista los techos por centro de un presupuesto con totales calculados por el backend.
 */
export async function listarTechosPresupuesto(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  signal?: AbortSignal,
): Promise<ResultadoListaTechos> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/techos/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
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
      return { exito: true, techos: data };
    }

    return {
      exito: false,
      ...extraerError(error, 'No se pudieron consultar los techos.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar techos:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar los techos.',
    };
  }
}

/**
 * Crea un techo anual por centro de costo dentro de un presupuesto BOR.
 */
export async function crearTechoPresupuesto(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  datos: CrearTechoInput,
  signal?: AbortSignal,
): Promise<ResultadoTecho> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.POST(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/techos/',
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
      return { exito: true, techo: data };
    }

    return {
      exito: false,
      ...extraerError(error, 'No se pudo registrar el techo anual.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear techo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al registrar el techo anual.',
    };
  }
}

/**
 * Actualiza el importe anual de un techo existente.
 */
export async function editarTechoPresupuesto(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  idTecho: string,
  datos: EditarTechoInput,
  signal?: AbortSignal,
): Promise<ResultadoTecho> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.PATCH(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/techos/{id_techo}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
            id_techo: idTecho,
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
      return { exito: true, techo: data };
    }

    return {
      exito: false,
      ...extraerError(error, 'No se pudo actualizar el techo anual.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al editar techo:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al actualizar el techo anual.',
    };
  }
}

/**
 * Lista las asignaciones mensuales registradas para un techo.
 */
export async function listarAsignacionesTecho(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  idTecho: string,
  signal?: AbortSignal,
): Promise<ResultadoListaAsignaciones> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/techos/{id_techo}/asignaciones/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
            id_techo: idTecho,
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
      return { exito: true, asignaciones: data };
    }

    return {
      exito: false,
      ...extraerError(error, 'No se pudieron consultar las asignaciones.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar asignaciones:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar las asignaciones.',
    };
  }
}

/**
 * Fija un importe absoluto mensual (mes 1..12) para una cuenta dentro de un techo.
 */
export async function guardarAsignacionMensual(
  codigoEmpresa: string,
  idPlan: string,
  idPresupuesto: string,
  idTecho: string,
  idCuenta: string,
  mes: MesPresupuesto,
  datos: GuardarAsignacionInput,
  signal?: AbortSignal,
): Promise<ResultadoAsignacion> {
  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { data, response, error } = await cliente.PUT(
      '/api/v1/empresas/{codigo_empresa}/planes/{id_plan}/presupuestos/{id_presupuesto}/techos/{id_techo}/asignaciones/{id_cuenta}/{mes}/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
            id_plan: idPlan,
            id_presupuesto: idPresupuesto,
            id_techo: idTecho,
            id_cuenta: idCuenta,
            mes,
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

    if (
      (response.status === 200 || response.status === 201 || response.ok) &&
      data
    ) {
      return { exito: true, asignacion: data };
    }

    return {
      exito: false,
      ...extraerError(error, 'No se pudo guardar la asignación mensual.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al guardar asignación mensual:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al guardar la asignación mensual.',
    };
  }
}
