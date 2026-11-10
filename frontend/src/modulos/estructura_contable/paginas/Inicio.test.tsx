import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { consultarEstado } from '../api/estado';
import { Inicio } from './Inicio';

vi.mock('../api/estado', () => ({ consultarEstado: vi.fn() }));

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
});
