import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '../api/sesion';
import { Portal } from './Portal';

vi.mock('../api/sesion', () => ({
  consultarSesion: vi.fn(),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  listarPlanesEmpresa: vi.fn(),
  validarAccesoEmpresa: vi.fn(),
  prepararCsrf: vi.fn(),
  obtenerCookie: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.mocked(api.listarPlanesEmpresa).mockResolvedValue({
    exito: true,
    planes: [],
  });
});

it('muestra el fallo de consulta de sesion al abrir el portal', async () => {
  vi.mocked(api.consultarSesion).mockResolvedValue({
    autenticado: false,
    mensaje: 'No se pudo verificar la sesión con el servidor.',
  });
  render(<Portal />);
  await screen.findByRole('heading', { name: 'Iniciar sesión' });
  expect(screen.queryByRole('alert')).not.toBeNull();
});

it('vuelve al login al intentar acceder con una sesion vencida', async () => {
  vi.mocked(api.consultarSesion).mockResolvedValue({
    autenticado: true,
    sesion: {
      usuario: {
        codigo_usuario: 'U1',
        nombre_usuario: 'usuario',
        rol_usuario: 'USR',
      },
      empresas: [{ codigo_empresa: 'E1', razon_social: 'Empresa de prueba' }],
    },
  });
  vi.mocked(api.validarAccesoEmpresa).mockResolvedValue({
    autorizado: false,
    mensaje: 'Inicie sesión para continuar.',
    sesionVencida: true,
  });
  render(<Portal />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Ingresar al Módulo I' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Iniciar sesión' }),
  ).toBeInTheDocument();
  expect(sessionStorage.getItem('portal_comun_empresa_activa')).toBeNull();
});

it('conserva la sesion si el acceso se deniega sin vencimiento', async () => {
  vi.mocked(api.consultarSesion).mockResolvedValue({
    autenticado: true,
    sesion: {
      usuario: {
        codigo_usuario: 'U1',
        nombre_usuario: 'usuario',
        rol_usuario: 'USR',
      },
      empresas: [{ codigo_empresa: 'E1', razon_social: 'Empresa de prueba' }],
    },
  });
  vi.mocked(api.validarAccesoEmpresa).mockResolvedValue({
    autorizado: false,
    mensaje: 'Empresa no autorizada.',
    sesionVencida: false,
  });
  render(<Portal />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Ingresar al Módulo I' }),
  );
  expect(
    await screen.findByText(/Acceso denegado para Módulo I/),
  ).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).toBeNull();
});

it('muestra el error de planes sin cerrar una sesion valida', async () => {
  vi.mocked(api.consultarSesion).mockResolvedValue({
    autenticado: true,
    sesion: {
      usuario: {
        codigo_usuario: 'U1',
        nombre_usuario: 'usuario',
        rol_usuario: 'USR',
      },
      empresas: [{ codigo_empresa: 'E1', razon_social: 'Empresa de prueba' }],
    },
  });
  vi.mocked(api.listarPlanesEmpresa).mockResolvedValue({
    exito: false,
    mensaje: 'Servicio de planes indisponible.',
  });
  render(<Portal />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Servicio de planes indisponible.',
  );
  expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).toBeNull();
});
