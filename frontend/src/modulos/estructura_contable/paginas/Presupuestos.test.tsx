import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiPresupuestos from '../api/presupuestos';
import { Presupuestos } from './Presupuestos';

vi.mock('../api/presupuestos', () => ({
  listarPresupuestosPlan: vi.fn(),
  consultarPresupuestoPlan: vi.fn(),
  crearPresupuestoPlan: vi.fn(),
}));

const presupuestoEjemplo: apiPresupuestos.Presupuesto = {
  id_presupuesto: '44444444-4444-4444-4444-444444444444',
  codigo_empresa: 'EMP-DEMO',
  id_plan: '22222222-2222-2222-2222-222222222222',
  codigo_plan: 'GENERAL',
  codigo_presupuesto: 'PRES-2026-V1',
  nombre_presupuesto: 'Presupuesto Anual 2026',
  anio: 2026,
  version: 1,
  codigo_moneda: 'PEN',
  estado_presupuesto: 'BOR',
  creado_en: '2026-12-13T10:00:00Z',
};

describe('Cabeceras de Presupuesto (HU07.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiPresupuestos.listarPresupuestosPlan).mockResolvedValue({
      exito: true,
      presupuestos: [presupuestoEjemplo],
    });
  });

  it('lista presupuestos y permite consultar detalle con contexto, versión y estado', async () => {
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoEjemplo,
    });

    render(
      <Presupuestos
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={presupuestoEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    expect(
      await screen.findByText('Presupuesto Anual 2026'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(
      await screen.findByText(presupuestoEjemplo.id_presupuesto),
    ).toBeInTheDocument();
    expect(screen.getByText('EMP-DEMO · GENERAL')).toBeInTheDocument();
    expect(screen.getByText('2026 · v1')).toBeInTheDocument();
    expect(
      screen.getByText('BOR · Borrador', { selector: 'span' }),
    ).toBeInTheDocument();
  });

  it('permite crear un borrador BOR y muestra errores del servidor', async () => {
    vi.mocked(apiPresupuestos.crearPresupuestoPlan)
      .mockResolvedValueOnce({
        exito: true,
        presupuesto: {
          ...presupuestoEjemplo,
          codigo_presupuesto: 'PRES-2026-V2',
          version: 2,
        },
      })
      .mockResolvedValueOnce({
        exito: false,
        mensaje: 'Solo se admite la moneda PEN.',
      });

    render(
      <Presupuestos
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={presupuestoEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByText('Presupuesto Anual 2026');

    fireEvent.change(screen.getByLabelText('Código de presupuesto'), {
      target: { value: 'PRES-2026-V2' },
    });
    fireEvent.change(screen.getByLabelText('Versión'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear borrador' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Presupuesto PRES-2026-V2 creado en estado BOR (v2).',
    );

    fireEvent.change(screen.getByLabelText('Código de presupuesto'), {
      target: { value: 'PRES-2026-USD' },
    });
    fireEvent.change(screen.getByLabelText('Moneda'), {
      target: { value: 'USD' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear borrador' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Solo se admite la moneda PEN.',
    );
  });

  it('filtra por año y estado y maneja vencimiento de sesión', async () => {
    const onSesionExpirada = vi.fn();

    render(
      <Presupuestos
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={presupuestoEjemplo.id_plan}
        codigoPlan="GENERAL"
        onSesionExpirada={onSesionExpirada}
      />,
    );

    await screen.findByText('Presupuesto Anual 2026');

    fireEvent.change(screen.getByLabelText('Filtrar presupuestos por año'), {
      target: { value: '2026' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar presupuestos por estado'), {
      target: { value: 'BOR' },
    });

    await waitFor(() => {
      expect(apiPresupuestos.listarPresupuestosPlan).toHaveBeenLastCalledWith(
        'EMP-DEMO',
        presupuestoEjemplo.id_plan,
        { anio: 2026, estado_presupuesto: 'BOR' },
        expect.any(AbortSignal),
      );
    });

    vi.mocked(apiPresupuestos.listarPresupuestosPlan).mockResolvedValueOnce({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Sesión expirada.',
    });

    fireEvent.change(screen.getByLabelText('Filtrar presupuestos por estado'), {
      target: { value: 'APR' },
    });

    await waitFor(() => {
      expect(onSesionExpirada).toHaveBeenCalledTimes(1);
    });
  });
});
