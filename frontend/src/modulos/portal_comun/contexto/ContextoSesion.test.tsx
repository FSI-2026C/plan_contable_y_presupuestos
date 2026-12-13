import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { consultarSesion, listarPlanesEmpresa } from '../api/sesion';
import { ProveedorSesion } from './ContextoSesion';
import { useSesion } from './useSesion';

vi.mock('../api/sesion', () => ({
  consultarSesion: vi.fn(),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  listarPlanesEmpresa: vi.fn(),
}));

function EstadoDePrueba() {
  const { cargando, planSeleccionado, seleccionarPlan, seleccionarEmpresa } =
    useSesion();

  if (cargando) {
    return <p>Cargando</p>;
  }

  return (
    <>
      <p role="status">{planSeleccionado ?? 'Sin seleccionar'}</p>
      <button onClick={() => seleccionarPlan('PLAN-NORTE')}>Elegir plan</button>
      <button onClick={() => seleccionarEmpresa('EMP-02')}>
        Cambiar empresa
      </button>
      <button onClick={() => seleccionarEmpresa('EMP-01')}>
        Conservar empresa
      </button>
    </>
  );
}

describe('Plan y empresa del portal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    sessionStorage.setItem('portal_comun_empresa_activa', 'EMP-01');
    vi.mocked(listarPlanesEmpresa).mockResolvedValue({
      exito: true,
      planes: [],
    });
    vi.mocked(consultarSesion).mockResolvedValue({
      autenticado: true,
      sesion: {
        usuario: {
          codigo_usuario: 'USR-01',
          nombre_usuario: 'contador',
          rol_usuario: 'USR',
        },
        empresas: [
          { codigo_empresa: 'EMP-01', razon_social: 'Empresa Norte' },
          { codigo_empresa: 'EMP-02', razon_social: 'Empresa Sur' },
        ],
      },
    });
  });

  it('no restaura un plan guardado que el servidor no ha validado', async () => {
    sessionStorage.setItem('portal_comun_plan_activo', 'PLAN-ANTERIOR');
    render(
      <ProveedorSesion>
        <EstadoDePrueba />
      </ProveedorSesion>,
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Sin seleccionar',
    );
    expect(sessionStorage.getItem('portal_comun_plan_activo')).toBeNull();
  });

  it('limpia el plan al cambiar de empresa', async () => {
    render(
      <ProveedorSesion>
        <EstadoDePrueba />
      </ProveedorSesion>,
    );
    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Elegir plan' }));
    expect(screen.getByRole('status')).toHaveTextContent('PLAN-NORTE');

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar empresa' }));

    expect(screen.getByRole('status')).toHaveTextContent('Sin seleccionar');
    expect(sessionStorage.getItem('portal_comun_plan_activo')).toBeNull();
    expect(sessionStorage.getItem('portal_comun_empresa_activa')).toBe(
      'EMP-02',
    );
    await waitFor(() => {
      expect(listarPlanesEmpresa).toHaveBeenLastCalledWith(
        'EMP-02',
        expect.anything(),
      );
    });
  });

  it('conserva el plan si se selecciona la misma empresa', async () => {
    render(
      <ProveedorSesion>
        <EstadoDePrueba />
      </ProveedorSesion>,
    );
    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Elegir plan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conservar empresa' }));

    expect(screen.getByRole('status')).toHaveTextContent('PLAN-NORTE');
    expect(sessionStorage.getItem('portal_comun_plan_activo')).toBe(
      'PLAN-NORTE',
    );
  });

  it('selecciona automáticamente el plan activo único de la empresa', async () => {
    vi.mocked(listarPlanesEmpresa).mockResolvedValueOnce({
      exito: true,
      planes: [
        {
          id_plan: '00000000-0000-0000-0000-000000000001',
          codigo_empresa: 'EMP-01',
          codigo_plan: 'PCGE-2026',
          codigo_tipo_plan: 'PCGE',
          nombre_plan: 'Plan General',
          fecha_inicio: '2026-01-01',
          fecha_fin: null,
          estado_registro: 'A',
        },
      ],
    });

    render(
      <ProveedorSesion>
        <EstadoDePrueba />
      </ProveedorSesion>,
    );

    expect(await screen.findByText('PCGE-2026')).toBeInTheDocument();
    expect(sessionStorage.getItem('portal_comun_plan_activo')).toBe(
      'PCGE-2026',
    );
  });
});
