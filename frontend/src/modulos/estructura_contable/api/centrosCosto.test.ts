import { beforeEach, expect, it, vi } from 'vitest';
import { cliente } from '../../../compartido/api/cliente';
import {
  actualizarCentroCosto,
  consultarCentroCosto,
  crearCentroCosto,
  listarCentrosCosto,
} from './centrosCosto';

vi.mock('../../../compartido/api/cliente', () => ({
  cliente: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn() },
}));
vi.mock('../../portal_comun/api/sesion', () => ({
  obtenerCookie: vi.fn(() => 'token-prueba'),
  prepararCsrf: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

it.each(['lista', 'detalle', 'alta', 'edicion'])(
  'identifica HTTP 401 en %s',
  async (operacion) => {
    const respuesta = {
      response: new Response(null, { status: 401 }),
      error: {
        error: {
          codigo: 'SESION_REQUERIDA',
          mensaje: 'Inicie sesion',
          campos: {},
        },
      },
    };
    vi.mocked(cliente.GET).mockResolvedValue(respuesta);
    vi.mocked(cliente.POST).mockResolvedValue(respuesta);
    vi.mocked(cliente.PATCH).mockResolvedValue(respuesta);
    const consultas = {
      lista: () => listarCentrosCosto('EMP-DEMO'),
      detalle: () => consultarCentroCosto('EMP-DEMO', 'ADM'),
      alta: () =>
        crearCentroCosto('EMP-DEMO', {
          codigo_centro: 'ADM',
          nombre_centro: 'Administración',
          codigo_centro_padre: null,
          estado_registro: 'A',
        }),
      edicion: () =>
        actualizarCentroCosto('EMP-DEMO', 'ADM', {
          nombre_centro: 'Administración central',
        }),
    };
    const resultado = await consultas[operacion as keyof typeof consultas]();
    expect(resultado).toEqual({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
    });
  },
);
