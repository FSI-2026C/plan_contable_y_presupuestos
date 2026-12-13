import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiCentros from '../../estructura_contable/api/centrosCosto';
import * as apiAdministracion from '../api/administracion';
import * as apiSesion from '../api/sesion';
import { Portal } from './Portal';

vi.mock('../api/sesion', () => ({
  consultarSesion: vi.fn(),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  validarAccesoEmpresa: vi.fn(),
  listarPlanesEmpresa: vi.fn(),
  prepararCsrf: vi.fn(),
  obtenerCookie: vi.fn(),
}));

vi.mock('../api/administracion', () => ({
  listarEmpresasAdmin: vi.fn(),
  crearEmpresaAdmin: vi.fn(),
  listarUsuariosAdmin: vi.fn(),
  crearUsuarioAdmin: vi.fn(),
  listarAsignacionesAdmin: vi.fn(),
  crearAsignacionAdmin: vi.fn(),
}));

vi.mock('../../estructura_contable/api/estado', () => ({
  consultarEstado: vi.fn().mockResolvedValue({ estado: 'disponible' }),
}));

vi.mock('../../estructura_contable/api/centrosCosto', () => ({
  listarCentrosCosto: vi.fn().mockResolvedValue({ exito: true, datos: [] }),
  consultarCentroCosto: vi.fn(),
  crearCentroCosto: vi.fn(),
  actualizarCentroCosto: vi.fn(),
}));

describe('Portal común y acceso a los módulos (HU01.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.mocked(apiSesion.listarPlanesEmpresa).mockResolvedValue({
      exito: true,
      planes: [],
    });
  });

  it('muestra la pantalla de inicio de sesión cuando no hay sesión activa', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: false,
    });

    render(<Portal />);

    expect(
      await screen.findByRole('heading', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre de usuario')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
  });

  it('permite iniciar sesión y presenta el selector de empresas', async () => {
    vi.mocked(apiSesion.consultarSesion)
      .mockResolvedValueOnce({ autenticado: false })
      .mockResolvedValueOnce({
        autenticado: true,
        sesion: {
          usuario: {
            codigo_usuario: 'USR-01',
            nombre_usuario: 'carlos_contador',
            rol_usuario: 'USR',
          },
          empresas: [
            { codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte S.A.C.' },
            { codigo_empresa: 'EMP-02', razon_social: 'Empresa Sur S.A.C.' },
          ],
        },
      });

    vi.mocked(apiSesion.iniciarSesion).mockResolvedValue({ exito: true });

    render(<Portal />);

    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
      target: { value: 'carlos_contador' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'clave123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Acceder al portal' }));

    expect(
      await screen.findByRole('heading', { name: 'Seleccione una empresa' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Empresa Norte S.A.C.')).toBeInTheDocument();
    expect(screen.getByText('Empresa Sur S.A.C.')).toBeInTheDocument();
  });

  it('muestra estado vacío si el usuario no tiene empresas autorizadas', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-02',
          nombre_usuario: 'sin_empresas',
          rol_usuario: 'USR',
        },
        empresas: [],
      },
    });

    render(<Portal />);

    expect(
      await screen.findByRole('heading', { name: 'Sin empresas autorizadas' }),
    ).toBeInTheDocument();
  });

  it('muestra el lanzador de módulos y permite ingresar al Módulo I cuando hay empresa activa', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-01',
          nombre_usuario: 'carlos_contador',
          rol_usuario: 'USR',
        },
        empresas: [
          { codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte S.A.C.' },
        ],
      },
    });

    vi.mocked(apiSesion.validarAccesoEmpresa).mockResolvedValue({
      autorizado: true,
      acceso: {
        codigo_empresa: 'EMP-01',
        usuario: {
          codigo_usuario: 'USR-01',
          nombre_usuario: 'carlos_contador',
          rol_usuario: 'USR',
        },
      },
    });

    render(<Portal />);

    expect(await screen.findByText('Empresa Norte S.A.C.')).toBeInTheDocument();
    expect(screen.getByText('Estructura y Presupuestos')).toBeInTheDocument();
    expect(screen.getByText('Comprobantes y Asientos')).toBeInTheDocument();
    expect(screen.getByText('Tesorería y Moneda')).toBeInTheDocument();

    const botonModulo1 = screen.getByRole('button', {
      name: 'Ingresar al Módulo I',
    });

    fireEvent.click(botonModulo1);

    expect(
      await screen.findByText('Volver al portal principal'),
    ).toBeInTheDocument();
  });

  it('muestra pestañas de administración exclusivamente para rol ADM', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-ADM',
          nombre_usuario: 'admin_general',
          rol_usuario: 'ADM',
        },
        empresas: [
          { codigo_empresa: 'EMP-01', razon_social: 'Empresa Principal' },
        ],
      },
    });

    vi.mocked(apiAdministracion.listarEmpresasAdmin).mockResolvedValue({
      exito: true,
      datos: [
        {
          codigo_empresa: 'EMP-01',
          ruc: '20123456789',
          razon_social: 'Empresa Principal',
          empresa_prueba: 'N',
          estado_registro: 'A',
        },
      ],
    });

    render(<Portal />);

    expect(
      await screen.findByRole('button', { name: 'Empresas (ADM)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Usuarios (ADM)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Asignaciones (ADM)' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Empresas (ADM)' }));

    expect(
      await screen.findByRole('heading', {
        name: 'Administración de Empresas',
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('20123456789')).toBeInTheDocument();
  });

  it('no muestra administración ni consulta sus API para rol USR', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-01',
          nombre_usuario: 'contador',
          rol_usuario: 'USR',
        },
        empresas: [{ codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte' }],
      },
    });

    render(<Portal />);

    expect(await screen.findByText('Empresa Norte')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Empresas (ADM)' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Usuarios (ADM)' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Asignaciones (ADM)' }),
    ).not.toBeInTheDocument();
    expect(apiAdministracion.listarEmpresasAdmin).not.toHaveBeenCalled();
    expect(apiAdministracion.listarUsuariosAdmin).not.toHaveBeenCalled();
    expect(apiAdministracion.listarAsignacionesAdmin).not.toHaveBeenCalled();
  });

  it.each(['respuesta', 'excepcion'])(
    'conserva la sesión si falla el cierre (%s) y permite reintentar',
    async (fallo) => {
      vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
        autenticado: true,
        sesion: {
          usuario: {
            codigo_usuario: 'USR-01',
            nombre_usuario: 'contador',
            rol_usuario: 'USR',
          },
          empresas: [
            { codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte' },
          ],
        },
      });

      if (fallo === 'respuesta') {
        vi.mocked(apiSesion.cerrarSesion).mockResolvedValueOnce({
          exito: false,
          mensaje: 'No se pudo confirmar el cierre en el servidor.',
        });
      } else {
        vi.mocked(apiSesion.cerrarSesion).mockRejectedValueOnce(
          new Error('Conexión interrumpida'),
        );
      }

      render(<Portal />);
      fireEvent.click(
        await screen.findByRole('button', { name: 'Cerrar sesión' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        fallo === 'respuesta'
          ? 'No se pudo confirmar el cierre en el servidor.'
          : 'No se pudo cerrar la sesión. Inténtelo nuevamente.',
      );
      expect(
        screen.getByRole('button', { name: 'Cerrar sesión' }),
      ).toBeEnabled();
      expect(
        screen.queryByRole('heading', { name: 'Iniciar sesión' }),
      ).not.toBeInTheDocument();
      expect(sessionStorage.getItem('portal_comun_empresa_activa')).toBe(
        'EMP-01',
      );

      vi.mocked(apiSesion.cerrarSesion).mockResolvedValueOnce({ exito: true });
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

      expect(
        await screen.findByRole('heading', { name: 'Iniciar sesión' }),
      ).toBeInTheDocument();
      expect(sessionStorage.getItem('portal_comun_empresa_activa')).toBeNull();
      expect(apiSesion.cerrarSesion).toHaveBeenCalledTimes(2);
    },
  );

  it('permite cerrar sesión y vuelve al formulario de login', async () => {
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-01',
          nombre_usuario: 'carlos_contador',
          rol_usuario: 'USR',
        },
        empresas: [
          { codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte S.A.C.' },
        ],
      },
    });

    vi.mocked(apiSesion.cerrarSesion).mockResolvedValue({ exito: true });

    render(<Portal />);

    const botonCerrar = await screen.findByRole('button', {
      name: 'Cerrar sesión',
    });

    fireEvent.click(botonCerrar);

    expect(
      await screen.findByRole('heading', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument();
  });

  it('regresa al login y limpia la empresa al recibir 401 en centros', async () => {
    const usuario = {
      codigo_usuario: 'USR-01',
      nombre_usuario: 'contador',
      rol_usuario: 'USR' as const,
    };
    vi.mocked(apiSesion.consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario,
        empresas: [{ codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte' }],
      },
    });
    vi.mocked(apiSesion.validarAccesoEmpresa).mockResolvedValue({
      autorizado: true,
      acceso: { codigo_empresa: 'EMP-01', usuario },
    });
    vi.mocked(apiCentros.listarCentrosCosto).mockResolvedValueOnce({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado.',
    });
    render(<Portal />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ingresar al Módulo I' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Maestro de Centros de Costo' }),
    ).not.toBeInTheDocument();
    expect(sessionStorage.getItem('portal_comun_empresa_activa')).toBeNull();
  });
});
