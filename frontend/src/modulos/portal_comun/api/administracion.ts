import { cliente } from '../../../compartido/api/cliente';
import type { components } from '../../../compartido/api/esquema';
import { obtenerCookie, prepararCsrf } from './sesion';

export type EmpresaAdministrativa =
  components['schemas']['EmpresaAdministrativa'];
export type EmpresaAdministrativaRequest =
  components['schemas']['EmpresaAdministrativaRequest'];
export type UsuarioAdministrativo =
  components['schemas']['UsuarioAdministrativo'];
export type UsuarioAdministrativoRequest =
  components['schemas']['UsuarioAdministrativoRequest'];
export type AsignacionAdministrativa =
  components['schemas']['AsignacionAdministrativa'];
export type AsignacionAdministrativaRequest =
  components['schemas']['AsignacionAdministrativaRequest'];

export type ResultadoListaAdmin<T> =
  { exito: true; datos: T[] } | { exito: false; mensaje: string };

export type ResultadoAccionAdmin =
  { exito: true } | { exito: false; mensaje: string };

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

async function obtenerTokenCsrf(signal?: AbortSignal): Promise<string> {
  return obtenerCookie('csrftoken') ?? (await prepararCsrf(signal)) ?? '';
}

/**
 * Consulta la lista de todas las empresas para el panel de administración.
 */
export async function listarEmpresasAdmin(
  signal?: AbortSignal,
): Promise<ResultadoListaAdmin<EmpresaAdministrativa>> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/comun/v1/empresas/',
      {
        signal,
        params: {
          cookie: { sessionid: '' },
        },
      },
    );

    if (response.ok && data) {
      return { exito: true, datos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo obtener el catálogo de empresas.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar empresas:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar las empresas.',
    };
  }
}

/**
 * Registra una nueva empresa en el sistema.
 */
export async function crearEmpresaAdmin(
  datos: EmpresaAdministrativaRequest,
  signal?: AbortSignal,
): Promise<ResultadoAccionAdmin> {
  if (!datos.codigo_empresa || !datos.ruc || !datos.razon_social) {
    return {
      exito: false,
      mensaje: 'El código, RUC y razón social son requeridos.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { response, error } = await cliente.POST('/api/comun/v1/empresas/', {
      signal,
      params: {
        header: { 'X-CSRFToken': tokenCsrf },
        cookie: { sessionid: '' },
      },
      body: datos,
    });

    if (response.status === 201 || response.ok) {
      return { exito: true };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo registrar la empresa.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear empresa:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al registrar la empresa.',
    };
  }
}

/**
 * Consulta la lista de todos los usuarios para el panel de administración.
 */
export async function listarUsuariosAdmin(
  signal?: AbortSignal,
): Promise<ResultadoListaAdmin<UsuarioAdministrativo>> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/comun/v1/usuarios/',
      {
        signal,
        params: {
          cookie: { sessionid: '' },
        },
      },
    );

    if (response.ok && data) {
      return { exito: true, datos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudo obtener la lista de usuarios.',
      ),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al listar usuarios:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al consultar los usuarios.',
    };
  }
}

/**
 * Registra un nuevo usuario en el sistema.
 */
export async function crearUsuarioAdmin(
  datos: UsuarioAdministrativoRequest,
  signal?: AbortSignal,
): Promise<ResultadoAccionAdmin> {
  if (
    !datos.codigo_usuario ||
    !datos.nombre_usuario ||
    !datos.nombre_completo ||
    !datos.contrasena
  ) {
    return {
      exito: false,
      mensaje:
        'El código, nombre de usuario, nombre completo y contraseña son requeridos.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { response, error } = await cliente.POST('/api/comun/v1/usuarios/', {
      signal,
      params: {
        header: { 'X-CSRFToken': tokenCsrf },
        cookie: { sessionid: '' },
      },
      body: datos,
    });

    if (response.status === 201 || response.ok) {
      return { exito: true };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo registrar el usuario.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear usuario:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al registrar el usuario.',
    };
  }
}

/**
 * Consulta las asignaciones de empresas a usuarios.
 */
export async function listarAsignacionesAdmin(
  signal?: AbortSignal,
): Promise<ResultadoListaAdmin<AsignacionAdministrativa>> {
  try {
    const { data, response, error } = await cliente.GET(
      '/api/comun/v1/asignaciones/',
      {
        signal,
        params: {
          cookie: { sessionid: '' },
        },
      },
    );

    if (response.ok && data) {
      return { exito: true, datos: data };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(
        error,
        'No se pudieron obtener las asignaciones.',
      ),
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
 * Crea una nueva asignación de empresa a usuario.
 */
export async function crearAsignacionAdmin(
  datos: AsignacionAdministrativaRequest,
  signal?: AbortSignal,
): Promise<ResultadoAccionAdmin> {
  if (!datos.codigo_usuario || !datos.codigo_empresa) {
    return {
      exito: false,
      mensaje: 'El usuario y la empresa son requeridos.',
    };
  }

  try {
    const tokenCsrf = await obtenerTokenCsrf(signal);
    const { response, error } = await cliente.POST(
      '/api/comun/v1/asignaciones/',
      {
        signal,
        params: {
          header: { 'X-CSRFToken': tokenCsrf },
          cookie: { sessionid: '' },
        },
        body: datos,
      },
    );

    if (response.status === 201 || response.ok) {
      return { exito: true };
    }

    return {
      exito: false,
      mensaje: extraerMensajeError(error, 'No se pudo crear la asignación.'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    console.error('Error al crear asignación:', err);

    return {
      exito: false,
      mensaje: 'Error de conexión al crear la asignación.',
    };
  }
}
