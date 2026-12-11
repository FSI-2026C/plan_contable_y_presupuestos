import { beforeEach, expect, it, vi } from 'vitest';
import { cliente } from '../../../compartido/api/cliente';
import {
  editarEmpresaAdmin,
  editarUsuarioAdmin,
  editarAsignacionAdmin,
  listarEmpresasAdmin,
} from './administracion';

vi.mock('../../../compartido/api/cliente', () => ({
  cliente: { GET: vi.fn(), PATCH: vi.fn() },
}));
vi.mock('./sesion', () => ({
  obtenerCookie: vi.fn(() => 'token-prueba'),
  prepararCsrf: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

it('edita una empresa por su clave e incluye CSRF', async () => {
  vi.mocked(cliente.PATCH).mockResolvedValue({
    response: new Response(null, { status: 200 }),
    data: { codigo_usuario: 'U1', codigo_empresa: 'E1', estado_registro: 'A' },
  });
  const datos = {
    razon_social: 'Nombre corregido',
    estado_registro: 'A' as const,
  };
  expect(await editarEmpresaAdmin('E1', datos)).toEqual({ exito: true });
  expect(cliente.PATCH).toHaveBeenCalledWith(
    '/api/comun/v1/empresas/{codigo_empresa}/',
    expect.objectContaining({
      params: expect.objectContaining({
        path: { codigo_empresa: 'E1' },
        header: { 'X-CSRFToken': 'token-prueba' },
      }),
      body: datos,
    }),
  );
});

it('edita rol y estado del usuario sin enviar una clave nueva', async () => {
  vi.mocked(cliente.PATCH).mockResolvedValue({
    response: new Response(null, { status: 200 }),
    data: { codigo_usuario: 'U1', codigo_empresa: 'E1', estado_registro: 'A' },
  });
  const datos = { rol_usuario: 'USR' as const, estado_registro: 'I' as const };
  await editarUsuarioAdmin('U1', datos);
  expect(cliente.PATCH).toHaveBeenCalledWith(
    '/api/comun/v1/usuarios/{codigo_usuario}/',
    expect.objectContaining({ body: datos }),
  );
});

it('revoca una asignacion por su clave compuesta', async () => {
  vi.mocked(cliente.PATCH).mockResolvedValue({
    response: new Response(null, { status: 200 }),
    data: { codigo_usuario: 'U1', codigo_empresa: 'E1', estado_registro: 'A' },
  });
  await editarAsignacionAdmin('U1', 'E1', 'I');
  expect(cliente.PATCH).toHaveBeenCalledWith(
    '/api/comun/v1/asignaciones/{codigo_usuario}/{codigo_empresa}/',
    expect.objectContaining({
      params: expect.objectContaining({
        path: { codigo_usuario: 'U1', codigo_empresa: 'E1' },
      }),
      body: { estado_registro: 'I' },
    }),
  );
});

it('conserva el error de PATCH y distingue una sesion vencida', async () => {
  vi.mocked(cliente.PATCH).mockResolvedValue({
    response: new Response(null, { status: 401 }),
    error: {
      error: {
        codigo: 'SESION_REQUERIDA',
        mensaje: 'Inicie sesión',
        campos: {},
      },
    },
  });
  expect(await editarAsignacionAdmin('U1', 'E1', 'I')).toEqual({
    exito: false,
    sesionVencida: true,
    mensaje: 'Inicie sesión',
  });
});

it('distingue tambien el vencimiento al consultar empresas', async () => {
  vi.mocked(cliente.GET).mockResolvedValue({
    response: new Response(null, { status: 401 }),
    error: {
      error: {
        codigo: 'SESION_REQUERIDA',
        mensaje: 'Inicie sesión',
        campos: {},
      },
    },
  });
  expect(await listarEmpresasAdmin()).toEqual({
    exito: false,
    sesionVencida: true,
    mensaje: 'Inicie sesión',
  });
});
