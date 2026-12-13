import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';

export type Usuario = components['schemas']['Usuario'];
export type Empresa = components['schemas']['Empresa'];
export type Sesion = components['schemas']['Sesion'];
export type Acceso = components['schemas']['Acceso'];
export type PlanContable = components['schemas']['PlanContable'];
export type CredencialesRequest = components['schemas']['CredencialesRequest'];
export type RolUsuario = components['schemas']['RolUsuarioEnum'];

/**
 * Lee una cookie del documento por su nombre.
 */
export function obtenerCookie(nombre: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }

  const cookies = document.cookie ? document.cookie.split('; ') : [];

  for (const cookie of cookies) {
    const [clave, ...valor] = cookie.split('=');

    if (clave === nombre) {
      return decodeURIComponent(valor.join('='));
    }
  }

  return null;
}

/**
 * Prepara la cookie csrftoken solicitándola al backend si no existe.
 */
export async function prepararCsrf(
  signal?: AbortSignal,
): Promise<string | null> {
  let token = obtenerCookie('csrftoken');

  if (token) {
    return token;
  }

  try {
    await cliente.GET('/api/comun/v1/csrf/', { signal });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    console.error('Error al preparar CSRF del portal:', error);
  }

  token = obtenerCookie('csrftoken');

  return token;
}

export type ResultadoConsultaSesion =
  | { autenticado: true; sesion: Sesion }
  | { autenticado: false; mensaje?: string };

/**
 * Consulta la sesión activa del usuario actual.
 */
export async function consultarSesion(
  signal?: AbortSignal,
): Promise<ResultadoConsultaSesion> {
  try {
    const { data, response } = await cliente.GET('/api/comun/v1/sesion/', {
      signal,
      params: {
        cookie: {
          sessionid: '',
        },
      },
    });

    if (response.status === 401) {
      return { autenticado: false };
    }

    if (!response.ok || !data) {
      return {
        autenticado: false,
        mensaje: 'No se pudo verificar la sesión con el servidor.',
      };
    }

    return {
      autenticado: true,
      sesion: data,
    };
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    console.error('Error al consultar sesión del portal:', error);

    return {
      autenticado: false,
      mensaje: 'Error de conexión al consultar la sesión.',
    };
  }
}

export type ResultadoInicioSesion =
  { exito: true } | { exito: false; mensaje: string };

/**
 * Inicia sesión enviando credenciales y cabecera CSRF.
 */
export async function iniciarSesion(
  credenciales: CredencialesRequest,
  signal?: AbortSignal,
): Promise<ResultadoInicioSesion> {
  const tokenCsrf = (await prepararCsrf(signal)) ?? '';

  try {
    const { response, error } = await cliente.POST('/api/comun/v1/sesion/', {
      signal,
      params: {
        header: {
          'X-CSRFToken': tokenCsrf,
        },
      },
      body: credenciales,
    });

    if (response.status === 204 || response.ok) {
      return { exito: true };
    }

    if (error && typeof error === 'object' && 'error' in error) {
      const detalle = error.error;

      return {
        exito: false,
        mensaje: detalle.mensaje || 'Credenciales inválidas.',
      };
    }

    return {
      exito: false,
      mensaje: 'No se pudo iniciar sesión. Compruebe sus credenciales.',
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al iniciar sesión:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al comunicarse con el servidor.',
    };
  }
}

export type ResultadoCierreSesion =
  { exito: true } | { exito: false; mensaje: string };

/**
 * Cierra la sesión activa en el servidor.
 */
export async function cerrarSesion(
  signal?: AbortSignal,
): Promise<ResultadoCierreSesion> {
  const tokenCsrf =
    obtenerCookie('csrftoken') ?? (await prepararCsrf(signal)) ?? '';

  try {
    const { response, error } = await cliente.DELETE('/api/comun/v1/sesion/', {
      signal,
      params: {
        header: {
          'X-CSRFToken': tokenCsrf,
        },
      },
    });

    if (response.status === 204 || response.ok) {
      return { exito: true };
    }

    if (error && typeof error === 'object' && 'error' in error) {
      const detalle = error.error;

      return {
        exito: false,
        mensaje: detalle.mensaje || 'Error al cerrar sesión.',
      };
    }

    return {
      exito: false,
      mensaje: 'No se pudo cerrar la sesión correctamente.',
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al cerrar sesión:', err);

    return {
      exito: false,
      mensaje: 'Error de red al cerrar la sesión.',
    };
  }
}

export type ResultadoValidarAcceso =
  | { autorizado: true; acceso: Acceso }
  | { autorizado: false; mensaje: string; sesionVencida?: boolean };

/**
 * Valida el acceso del usuario a una empresa específica.
 */
export async function validarAccesoEmpresa(
  codigoEmpresa: string,
  signal?: AbortSignal,
): Promise<ResultadoValidarAcceso> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/comun/v1/acceso/',
      {
        signal,
        params: {
          query: {
            codigo_empresa: codigoEmpresa,
          },
          cookie: {
            sessionid: '',
          },
        },
      },
    );

    if (response.ok && data) {
      return {
        autorizado: true,
        acceso: data,
      };
    }

    if (error && typeof error === 'object' && 'error' in error) {
      const detalle = error.error;

      return {
        autorizado: false,
        sesionVencida: response.status === 401,
        mensaje: detalle.mensaje || 'Acceso no autorizado.',
      };
    }

    return {
      autorizado: false,
      sesionVencida: response.status === 401,
      mensaje: 'No se pudo validar el acceso a la empresa.',
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al validar acceso:', err);

    return {
      autorizado: false,
      mensaje: 'Error de comunicación al validar el acceso.',
    };
  }
}

export type ResultadoListarPlanes =
  | { exito: true; planes: PlanContable[] }
  | { exito: false; mensaje: string; sesionVencida?: boolean };

/**
 * Consulta los planes contables activos de la empresa seleccionada.
 */
export async function listarPlanesEmpresa(
  codigoEmpresa: string,
  signal?: AbortSignal,
): Promise<ResultadoListarPlanes> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/v1/empresas/{codigo_empresa}/planes/',
      {
        signal,
        params: {
          path: {
            codigo_empresa: codigoEmpresa,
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

    if (response.ok && data) {
      return {
        exito: true,
        planes: data,
      };
    }

    if (error && typeof error === 'object' && 'error' in error) {
      const detalle = error.error;

      return {
        exito: false,
        sesionVencida: response.status === 401,
        mensaje:
          detalle.mensaje || 'No se pudieron consultar los planes activos.',
      };
    }

    return {
      exito: false,
      sesionVencida: response.status === 401,
      mensaje: 'No se pudieron consultar los planes activos.',
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar planes de la empresa:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar los planes activos.',
    };
  }
}
