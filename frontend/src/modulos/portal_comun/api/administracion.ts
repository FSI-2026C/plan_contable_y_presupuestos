import type { Empresa, RolUsuario, Usuario } from './sesion';

export interface AsignacionEmpresa {
  id_asignacion: string;
  codigo_usuario: string;
  codigo_empresa: string;
  activo: boolean;
}

export interface RegistroEmpresaInput {
  codigo_empresa: string;
  razon_social: string;
  activo: boolean;
}

export interface RegistroUsuarioInput {
  codigo_usuario: string;
  nombre_usuario: string;
  rol_usuario: RolUsuario;
  activo: boolean;
}

export interface RegistroAsignacionInput {
  codigo_usuario: string;
  codigo_empresa: string;
  activo: boolean;
}

// Datos de demostración claramente identificados como simulación mientras el backend habilita los endpoints ADM.
const empresasSimuladas: Empresa[] = [
  { codigo_empresa: 'EMP-DEMO', razon_social: 'Empresa Principal Demo S.A.C.' },
  {
    codigo_empresa: 'EMP-02',
    razon_social: 'Servicios Integrados del Sur S.R.L.',
  },
];

const usuariosSimulados: (Usuario & { activo: boolean })[] = [
  {
    codigo_usuario: 'USR-ADM',
    nombre_usuario: 'administrador',
    rol_usuario: 'ADM',
    activo: true,
  },
  {
    codigo_usuario: 'USR-DEMO',
    nombre_usuario: 'usuario_demo',
    rol_usuario: 'USR',
    activo: true,
  },
];

const asignacionesSimuladas: AsignacionEmpresa[] = [
  {
    id_asignacion: 'ASIG-01',
    codigo_usuario: 'USR-ADM',
    codigo_empresa: 'EMP-DEMO',
    activo: true,
  },
  {
    id_asignacion: 'ASIG-02',
    codigo_usuario: 'USR-DEMO',
    codigo_empresa: 'EMP-DEMO',
    activo: true,
  },
  {
    id_asignacion: 'ASIG-03',
    codigo_usuario: 'USR-ADM',
    codigo_empresa: 'EMP-02',
    activo: true,
  },
];

/**
 * Consulta la lista de todas las empresas para el panel de administración.
 */
export async function listarEmpresasAdmin(): Promise<Empresa[]> {
  // Simulación temporal claramente identificada para la vista ADM
  return [...empresasSimuladas];
}

/**
 * Registra una nueva empresa en el sistema.
 */
export async function crearEmpresaAdmin(
  datos: RegistroEmpresaInput,
): Promise<{ exito: boolean; mensaje?: string }> {
  if (!datos.codigo_empresa || !datos.razon_social) {
    return {
      exito: false,
      mensaje: 'El código y la razón social son requeridos.',
    };
  }

  const duplicado = empresasSimuladas.some(
    (e) =>
      e.codigo_empresa.toUpperCase() === datos.codigo_empresa.toUpperCase(),
  );

  if (duplicado) {
    return { exito: false, mensaje: 'Ya existe una empresa con ese código.' };
  }

  empresasSimuladas.push({
    codigo_empresa: datos.codigo_empresa.toUpperCase(),
    razon_social: datos.razon_social,
  });

  return { exito: true };
}

/**
 * Consulta la lista de todos los usuarios para el panel de administración.
 */
export async function listarUsuariosAdmin(): Promise<
  (Usuario & { activo: boolean })[]
> {
  return [...usuariosSimulados];
}

/**
 * Registra un nuevo usuario en el sistema.
 */
export async function crearUsuarioAdmin(
  datos: RegistroUsuarioInput,
): Promise<{ exito: boolean; mensaje?: string }> {
  if (!datos.codigo_usuario || !datos.nombre_usuario) {
    return {
      exito: false,
      mensaje: 'El código y nombre de usuario son requeridos.',
    };
  }

  const duplicado = usuariosSimulados.some(
    (u) =>
      u.codigo_usuario.toUpperCase() === datos.codigo_usuario.toUpperCase(),
  );

  if (duplicado) {
    return { exito: false, mensaje: 'Ya existe un usuario con ese código.' };
  }

  usuariosSimulados.push({
    codigo_usuario: datos.codigo_usuario.toUpperCase(),
    nombre_usuario: datos.nombre_usuario,
    rol_usuario: datos.rol_usuario,
    activo: datos.activo,
  });

  return { exito: true };
}

/**
 * Consulta las asignaciones de empresas a usuarios.
 */
export async function listarAsignacionesAdmin(): Promise<AsignacionEmpresa[]> {
  return [...asignacionesSimuladas];
}

/**
 * Crea una nueva asignación de empresa a usuario.
 */
export async function crearAsignacionAdmin(
  datos: RegistroAsignacionInput,
): Promise<{ exito: boolean; mensaje?: string }> {
  const existe = asignacionesSimuladas.some(
    (a) =>
      a.codigo_usuario === datos.codigo_usuario &&
      a.codigo_empresa === datos.codigo_empresa,
  );

  if (existe) {
    return { exito: false, mensaje: 'La asignación ya existe.' };
  }

  const nuevaId = `ASIG-${asignacionesSimuladas.length + 1}`;

  asignacionesSimuladas.push({
    id_asignacion: nuevaId,
    codigo_usuario: datos.codigo_usuario,
    codigo_empresa: datos.codigo_empresa,
    activo: datos.activo,
  });

  return { exito: true };
}
