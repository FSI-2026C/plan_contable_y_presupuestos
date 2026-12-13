import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiPresupuestos from '../api/presupuestos';
import { Presupuestos } from './Presupuestos';

vi.mock('../api/presupuestos', () => ({
  listarPresupuestosPlan: vi.fn(),
  consultarPresupuestoPlan: vi.fn(),
  crearPresupuestoPlan: vi.fn(),
  aprobarPresupuestoPlan: vi.fn(),
  anularPresupuestoPlan: vi.fn(),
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

describe('Confirmaciones y representación de estado (HU09.2)', () => {
  const presupuestoAprobado: apiPresupuestos.Presupuesto = {
    ...presupuestoEjemplo,
    estado_presupuesto: 'APR',
  };

  const presupuestoAnulado: apiPresupuestos.Presupuesto = {
    ...presupuestoEjemplo,
    estado_presupuesto: 'ANU',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permite confirmar aprobación de BOR a APR y actualiza a solo lectura', async () => {
    vi.mocked(apiPresupuestos.listarPresupuestosPlan)
      .mockResolvedValueOnce({
        exito: true,
        presupuestos: [presupuestoEjemplo],
      })
      .mockResolvedValue({
        exito: true,
        presupuestos: [presupuestoAprobado],
      });
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoEjemplo,
    });
    vi.mocked(apiPresupuestos.aprobarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoAprobado,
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
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(await screen.findByText('Borrador editable')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Gestionar techos y distribución mensual',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Aprobar presupuesto' }),
    );
    expect(
      screen.getByRole('region', { name: 'Confirmación de aprobación' }),
    ).toHaveTextContent(/solo puede existir un presupuesto aprobado/i);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(
      screen.queryByRole('region', { name: 'Confirmación de aprobación' }),
    ).not.toBeInTheDocument();
    expect(apiPresupuestos.aprobarPresupuestoPlan).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', { name: 'Aprobar presupuesto' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar aprobación' }),
    );

    await waitFor(() => {
      expect(apiPresupuestos.aprobarPresupuestoPlan).toHaveBeenCalledWith(
        'EMP-DEMO',
        presupuestoEjemplo.id_plan,
        presupuestoEjemplo.id_presupuesto,
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Presupuesto PRES-2026-V1 aprobado (APR). Quedó en solo lectura.',
    );
    expect(screen.getByText('Aprobado · Solo lectura')).toBeInTheDocument();
    expect(
      screen.getByText('APR · Aprobado', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Ver techos y distribución mensual (solo lectura)',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprobar presupuesto' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Anular presupuesto' }),
    ).toBeInTheDocument();
  });

  it('muestra error de negocio al fallar la aprobación y mantiene BOR', async () => {
    vi.mocked(apiPresupuestos.listarPresupuestosPlan).mockResolvedValue({
      exito: true,
      presupuestos: [presupuestoEjemplo],
    });
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoEjemplo,
    });
    vi.mocked(apiPresupuestos.aprobarPresupuestoPlan).mockResolvedValue({
      exito: false,
      mensaje: 'Ya existe un presupuesto aprobado para este plan y año.',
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
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await screen.findByText('Borrador editable');

    fireEvent.click(
      screen.getByRole('button', { name: 'Aprobar presupuesto' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar aprobación' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un presupuesto aprobado para este plan y año.',
    );
    expect(screen.getByText('Borrador editable')).toBeInTheDocument();
  });

  it('exige motivo al anular APR, muestra errores y transiciona a ANU histórico', async () => {
    vi.mocked(apiPresupuestos.listarPresupuestosPlan)
      .mockResolvedValueOnce({
        exito: true,
        presupuestos: [presupuestoAprobado],
      })
      .mockResolvedValue({
        exito: true,
        presupuestos: [presupuestoAnulado],
      });
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoAprobado,
    });
    vi.mocked(apiPresupuestos.anularPresupuestoPlan)
      .mockResolvedValueOnce({
        exito: false,
        mensaje: 'No cuenta con permisos para anular este presupuesto.',
      })
      .mockResolvedValueOnce({
        exito: true,
        presupuesto: presupuestoAnulado,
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
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(
      await screen.findByText('Aprobado · Solo lectura'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprobar presupuesto' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Anular presupuesto' }));
    fireEvent.change(screen.getByLabelText('Motivo de anulación'), {
      target: { value: '   ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar anulación' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El motivo de anulación es obligatorio.',
    );
    expect(apiPresupuestos.anularPresupuestoPlan).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Motivo de anulación'), {
      target: { value: '  Reemplazo por versión corregida  ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar anulación' }),
    );

    await waitFor(() => {
      expect(apiPresupuestos.anularPresupuestoPlan).toHaveBeenCalledWith(
        'EMP-DEMO',
        presupuestoEjemplo.id_plan,
        presupuestoEjemplo.id_presupuesto,
        'Reemplazo por versión corregida',
      );
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No cuenta con permisos para anular este presupuesto.',
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar anulación' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Presupuesto PRES-2026-V1 anulado (ANU). Se conserva como registro histórico en solo lectura.',
    );
    expect(
      screen.getByText('Anulado · Solo lectura, histórico'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprobar presupuesto' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Anular presupuesto' }),
    ).not.toBeInTheDocument();
  });

  it('representa estado ANU como solo lectura histórico sin botones de transición', async () => {
    vi.mocked(apiPresupuestos.listarPresupuestosPlan).mockResolvedValue({
      exito: true,
      presupuestos: [presupuestoAnulado],
    });
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan).mockResolvedValue({
      exito: true,
      presupuesto: presupuestoAnulado,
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
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(
      await screen.findByText('Anulado · Solo lectura, histórico'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('ANU · Anulado', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Ver techos y distribución mensual (solo lectura)',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprobar presupuesto' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Anular presupuesto' }),
    ).not.toBeInTheDocument();
  });

  it('notifica vencimiento de sesión (401) al aprobar o anular', async () => {
    const onSesionExpirada = vi.fn();
    const presupuestoAprobadoDistinto: apiPresupuestos.Presupuesto = {
      ...presupuestoAprobado,
      id_presupuesto: '55555555-5555-5555-5555-555555555555',
      codigo_presupuesto: 'PRES-2026-APR',
      nombre_presupuesto: 'Presupuesto Aprobado 2026',
    };

    vi.mocked(apiPresupuestos.listarPresupuestosPlan).mockResolvedValue({
      exito: true,
      presupuestos: [presupuestoEjemplo, presupuestoAprobadoDistinto],
    });
    vi.mocked(apiPresupuestos.consultarPresupuestoPlan)
      .mockResolvedValueOnce({
        exito: true,
        presupuesto: presupuestoEjemplo,
      })
      .mockResolvedValueOnce({
        exito: true,
        presupuesto: presupuestoAprobadoDistinto,
      });
    vi.mocked(apiPresupuestos.aprobarPresupuestoPlan).mockResolvedValueOnce({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
    });
    vi.mocked(apiPresupuestos.anularPresupuestoPlan).mockResolvedValueOnce({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
    });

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
    const [primerConsultar] = screen.getAllByRole('button', {
      name: 'Consultar',
    });

    if (!primerConsultar) {
      throw new Error('No se encontró el botón Consultar del borrador.');
    }

    fireEvent.click(primerConsultar);
    await screen.findByText('Borrador editable');
    fireEvent.click(
      screen.getByRole('button', { name: 'Aprobar presupuesto' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar aprobación' }),
    );

    await waitFor(() => {
      expect(onSesionExpirada).toHaveBeenCalledTimes(1);
    });

    const [segundoConsultar] = screen.getAllByRole('button', {
      name: 'Consultar',
    });

    if (!segundoConsultar) {
      throw new Error('No se encontró el botón Consultar del aprobado.');
    }

    fireEvent.click(segundoConsultar);
    await screen.findByText('Aprobado · Solo lectura');
    fireEvent.click(screen.getByRole('button', { name: 'Anular presupuesto' }));
    fireEvent.change(screen.getByLabelText('Motivo de anulación'), {
      target: { value: 'Sesión expirada en anulación' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar anulación' }),
    );

    await waitFor(() => {
      expect(onSesionExpirada).toHaveBeenCalledTimes(2);
    });
  });
});
