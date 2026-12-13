import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ContextoSesion,
  type ContextoSesionTipo,
} from '../../portal_comun/contexto/contextoDefinicion';
import { consultarEstado } from '../api/estado';
import { Inicio } from './Inicio';

vi.mock('../api/estado', () => ({ consultarEstado: vi.fn() }));
vi.mock('./CentrosCosto', () => ({
  CentrosCosto: () => <div>Vista centros</div>,
}));
vi.mock('./EjecucionPresupuestal', () => ({
  EjecucionPresupuestal: () => <div>Vista ejecución presupuestal</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Inicio', () => {
  it('muestra la conexión confirmada por el backend', async () => {
    vi.mocked(consultarEstado).mockResolvedValue({ estado: 'disponible' });
    render(<Inicio />);

    expect(
      await screen.findByText('Backend y base de datos disponibles.'),
    ).toBeInTheDocument();
  });

  it('informa un fallo de conexión sin mostrar éxito', async () => {
    vi.mocked(consultarEstado).mockResolvedValue({
      estado: 'no_disponible',
      mensaje: 'No se pudo conectar con el servidor.',
    });
    render(<Inicio />);

    expect(
      await screen.findByText(/No se pudo verificar la conexión/),
    ).toBeInTheDocument();
  });

  it('permite navegar a la pestaña de Ejecución con un plan activo', async () => {
    vi.mocked(consultarEstado).mockResolvedValue({ estado: 'disponible' });

    const sesionMock: ContextoSesionTipo = {
      usuario: {
        codigo_usuario: 'analista',
        nombre_usuario: 'analista',
        rol_usuario: 'USR',
      },
      empresas: [{ codigo_empresa: 'EMP-01', razon_social: 'Empresa Demo' }],
      empresaSeleccionada: {
        codigo_empresa: 'EMP-01',
        razon_social: 'Empresa Demo',
      },
      planes: [
        {
          id_plan: 'd646cae0-8bda-4a00-8d81-5169bc0c437b',
          codigo_empresa: 'EMP-01',
          codigo_plan: 'GENERAL',
          codigo_tipo_plan: '01',
          nombre_plan: 'Plan general',
          fecha_inicio: '2026-01-01',
          fecha_fin: null,
          estado_registro: 'A',
        },
      ],
      planSeleccionado: 'GENERAL',
      cargando: false,
      error: null,
      iniciarSesion: vi.fn(),
      cerrarSesion: vi.fn(),
      seleccionarEmpresa: vi.fn(),
      seleccionarPlan: vi.fn(),
      refrescarSesion: vi.fn(),
      invalidarSesion: vi.fn(),
    };

    render(
      <ContextoSesion.Provider value={sesionMock}>
        <Inicio />
      </ContextoSesion.Provider>,
    );

    const botonEjecucion = await screen.findByRole('button', {
      name: 'Ejecución',
    });

    fireEvent.click(botonEjecucion);

    expect(
      await screen.findByText('Vista ejecución presupuestal'),
    ).toBeInTheDocument();
  });
});
