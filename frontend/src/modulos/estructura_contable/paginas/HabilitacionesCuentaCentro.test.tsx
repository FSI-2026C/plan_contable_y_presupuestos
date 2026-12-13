import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  habilitarCentroCuenta,
  consultarDimensionesCuenta,
} from '../api/dimensiones';
import { listarCuentasPlan, type CuentaConsulta } from '../api/cuentas';
import { listarCentrosCosto, type CentroCosto } from '../api/centrosCosto';
import { HabilitacionesCuentaCentro } from './HabilitacionesCuentaCentro';

vi.mock('../api/dimensiones', () => ({
  consultarDimensionesCuenta: vi.fn(),
  habilitarCentroCuenta: vi.fn(),
}));
vi.mock('../api/cuentas', () => ({ listarCuentasPlan: vi.fn() }));
vi.mock('../api/centrosCosto', () => ({ listarCentrosCosto: vi.fn() }));

const codigoEmpresa = 'EMP-01';
const idPlan = 'd646cae0-8bda-4a00-8d81-5169bc0c437b';
const idCuenta = 'a4d49cc4-a2bf-45f2-a00f-78e2c7d34576';

const cuenta: CuentaConsulta = {
  id_cuenta: idCuenta,
  id_plan: idPlan,
  codigo_empresa: codigoEmpresa,
  codigo_plan: 'GENERAL',
  codigo_cuenta: '6211001',
  nombre_cuenta: 'Sueldos',
  codigo_pcge: '6211',
  descripcion_pcge: 'Gastos de personal',
  id_cuenta_padre: null,
  codigo_cuenta_padre: null,
  naturaleza: 'D',
  imputable: true,
  requiere_centro: true,
  presupuestable: true,
  fecha_inicio: '2026-01-01',
  fecha_fin: null,
  estado_registro: 'A',
};

const centroAdm: CentroCosto = {
  codigo_centro: 'ADM',
  nombre_centro: 'Administración',
  codigo_centro_padre: null,
  estado_registro: 'A',
};
const centroVen: CentroCosto = {
  codigo_centro: 'VEN',
  nombre_centro: 'Ventas',
  codigo_centro_padre: null,
  estado_registro: 'A',
};

const dimensionesIniciales = {
  cuenta_id: idCuenta,
  codigo_cuenta: '6211001',
  nombre: 'Sueldos',
  estado: 'A',
  imputable: true,
  requiere_centro: true,
  fecha_inicio: '2026-01-01',
  fecha_fin: null,
  fecha_operacion: '2026-06-01',
  centros_habilitados: ['ADM'],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listarCuentasPlan).mockResolvedValue({
    exito: true,
    pagina: {
      total: 1,
      pagina: 1,
      tamano_pagina: 100,
      total_paginas: 1,
      resultados: [cuenta],
    },
  });
  vi.mocked(listarCentrosCosto).mockResolvedValue({
    exito: true,
    datos: [centroAdm, centroVen],
  });
  vi.mocked(consultarDimensionesCuenta).mockResolvedValue({
    exito: true,
    dimensiones: dimensionesIniciales,
  });
  vi.mocked(habilitarCentroCuenta).mockResolvedValue({
    exito: true,
    dimensiones: {
      ...dimensionesIniciales,
      centros_habilitados: ['ADM', 'VEN'],
    },
  });
});

describe('HabilitacionesCuentaCentro', () => {
  it('consulta dimensiones por fecha y habilita un centro disponible', async () => {
    render(
      <HabilitacionesCuentaCentro
        codigoEmpresa={codigoEmpresa}
        razonSocial="Empresa de prueba"
        idPlan={idPlan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByRole('option', { name: /6211001 · Sueldos/ });
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Cuenta imputable' }),
      {
        target: { value: idCuenta },
      },
    );

    await waitFor(() => {
      expect(consultarDimensionesCuenta).toHaveBeenCalledWith(
        codigoEmpresa,
        idPlan,
        idCuenta,
        expect.any(String),
        expect.any(AbortSignal),
      );
    });

    fireEvent.change(screen.getByLabelText('Fecha de operación'), {
      target: { value: '2026-06-01' },
    });
    await screen.findByRole('button', { name: 'Habilitar' });
    fireEvent.click(screen.getByRole('button', { name: 'Habilitar' }));

    await waitFor(() => {
      expect(habilitarCentroCuenta).toHaveBeenCalledWith(
        codigoEmpresa,
        idPlan,
        idCuenta,
        {
          codigo_centro: 'VEN',
          fecha_operacion: '2026-06-01',
        },
      );
    });
    expect(
      await screen.findByText('Centro VEN habilitado para la cuenta.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Habilitado')).toHaveLength(2);
  });
});
