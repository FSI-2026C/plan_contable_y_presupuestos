import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiAsignaciones from '../api/asignaciones';
import * as apiCentros from '../api/centrosCosto';
import * as apiCuentas from '../api/cuentas';
import type { Presupuesto } from '../api/presupuestos';
import { EdicionMensualPresupuesto } from './EdicionMensualPresupuesto';

vi.mock('../api/asignaciones', () => ({
  listarTechosPresupuesto: vi.fn(),
  crearTechoPresupuesto: vi.fn(),
  editarTechoPresupuesto: vi.fn(),
  listarAsignacionesTecho: vi.fn(),
  guardarAsignacionMensual: vi.fn(),
}));

vi.mock('../api/centrosCosto', () => ({
  listarCentrosCosto: vi.fn(),
}));

vi.mock('../api/cuentas', () => ({
  listarCuentasPlan: vi.fn(),
}));

const presupuestoBor: Presupuesto = {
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

const techoEjemplo: apiAsignaciones.TechoSalida = {
  id_techo: '55555555-5555-5555-5555-555555555555',
  id_presupuesto: presupuestoBor.id_presupuesto,
  codigo_centro: 'ADM',
  importe_anual: '1000.00',
  total_asignado: '150.25',
  saldo_disponible: '849.75',
};

describe('Edición mensual y techos de presupuesto (HU08.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiAsignaciones.listarTechosPresupuesto).mockResolvedValue({
      exito: true,
      techos: [techoEjemplo],
    });
    vi.mocked(apiAsignaciones.listarAsignacionesTecho).mockResolvedValue({
      exito: true,
      asignaciones: [
        {
          id_asignacion: '66666666-6666-6666-6666-666666666666',
          id_techo: techoEjemplo.id_techo,
          id_cuenta: '11111111-1111-1111-1111-111111111111',
          codigo_cuenta: '6211001',
          nombre_cuenta: 'Sueldos administrativos',
          mes: 1,
          importe: '150.25',
        },
      ],
    });
    vi.mocked(apiCentros.listarCentrosCosto).mockResolvedValue({
      exito: true,
      datos: [
        {
          codigo_centro: 'ADM',
          nombre_centro: 'Administración',
          codigo_centro_padre: null,
          estado_registro: 'A',
        },
      ],
    });
    vi.mocked(apiCuentas.listarCuentasPlan).mockResolvedValue({
      exito: true,
      pagina: {
        total: 1,
        pagina: 1,
        tamano_pagina: 100,
        total_paginas: 1,
        resultados: [
          {
            id_cuenta: '11111111-1111-1111-1111-111111111111',
            id_plan: presupuestoBor.id_plan,
            codigo_empresa: 'EMP-DEMO',
            codigo_plan: 'GENERAL',
            codigo_cuenta: '6211001',
            nombre_cuenta: 'Sueldos administrativos',
            codigo_pcge: '6211',
            descripcion_pcge: 'Sueldos y salarios',
            id_cuenta_padre: null,
            codigo_cuenta_padre: null,
            naturaleza: 'D',
            imputable: true,
            requiere_centro: true,
            presupuestable: true,
            fecha_inicio: '2026-01-01',
            fecha_fin: null,
            estado_registro: 'A',
          },
        ],
      },
    });
  });

  it('muestra totales exactos del backend y permite guardar asignación mensual como texto decimal', async () => {
    vi.mocked(apiAsignaciones.guardarAsignacionMensual).mockResolvedValueOnce({
      exito: true,
      asignacion: {
        id_asignacion: '77777777-7777-7777-7777-777777777777',
        id_techo: techoEjemplo.id_techo,
        id_cuenta: '11111111-1111-1111-1111-111111111111',
        codigo_cuenta: '6211001',
        nombre_cuenta: 'Sueldos administrativos',
        mes: 2,
        importe: '200.50',
      },
    });

    render(
      <EdicionMensualPresupuesto
        codigoEmpresa="EMP-DEMO"
        idPlan={presupuestoBor.id_plan}
        presupuesto={presupuestoBor}
      />,
    );

    expect(
      (await screen.findAllByText('849.75')).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('150.25').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('2. Febrero'), {
      target: { value: '200.50' },
    });

    const botonesGuardar = screen.getAllByRole('button', { name: 'Guardar' });

    fireEvent.click(botonesGuardar[1]!);

    await waitFor(() => {
      expect(apiAsignaciones.guardarAsignacionMensual).toHaveBeenCalledWith(
        'EMP-DEMO',
        presupuestoBor.id_plan,
        presupuestoBor.id_presupuesto,
        techoEjemplo.id_techo,
        '11111111-1111-1111-1111-111111111111',
        2,
        { importe: '200.50' },
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Asignación guardada para mes 2: 200.50.',
    );
  });

  it('muestra error 409 TECHO_EXCEDIDO al superar el techo disponible', async () => {
    vi.mocked(apiAsignaciones.guardarAsignacionMensual).mockResolvedValueOnce({
      exito: false,
      codigo: 'TECHO_EXCEDIDO',
      mensaje: 'La suma de asignaciones supera el techo anual del centro.',
    });

    render(
      <EdicionMensualPresupuesto
        codigoEmpresa="EMP-DEMO"
        idPlan={presupuestoBor.id_plan}
        presupuesto={presupuestoBor}
      />,
    );

    await screen.findAllByText('849.75');

    fireEvent.change(screen.getByLabelText('3. Marzo'), {
      target: { value: '9000.00' },
    });

    const botonesGuardar = screen.getAllByRole('button', { name: 'Guardar' });

    fireEvent.click(botonesGuardar[2]!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La suma de asignaciones supera el techo anual del centro.',
    );
  });

  it('bloquea la edición cuando el presupuesto no está en BOR', async () => {
    render(
      <EdicionMensualPresupuesto
        codigoEmpresa="EMP-DEMO"
        idPlan={presupuestoBor.id_plan}
        presupuesto={{ ...presupuestoBor, estado_presupuesto: 'APR' }}
      />,
    );

    expect(
      await screen.findByText('Solo lectura (estado APR)'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Agregar techo' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Guardar' }),
    ).not.toBeInTheDocument();
  });
});
