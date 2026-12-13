import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarCentrosCosto, type CentroCosto } from '../api/centrosCosto';
import { listarCuentasPlan, type CuentaConsulta } from '../api/cuentas';
import {
  consultarEjecucionMensual,
  type EjecucionMensual,
} from '../api/ejecucion';
import { EjecucionPresupuestal } from './EjecucionPresupuestal';

vi.mock('../api/ejecucion', () => ({ consultarEjecucionMensual: vi.fn() }));
vi.mock('../api/cuentas', () => ({ listarCuentasPlan: vi.fn() }));
vi.mock('../api/centrosCosto', () => ({ listarCentrosCosto: vi.fn() }));

const codigoEmpresa = 'EMP-01';
const idPlan = 'd646cae0-8bda-4a00-8d81-5169bc0c437b';
const idCuenta = 'a4d49cc4-a2bf-45f2-a00f-78e2c7d34576';
const idCuentaNoPresupuestable = 'b4d49cc4-a2bf-45f2-a00f-78e2c7d34576';

const cuentaPresupuestable: CuentaConsulta = {
  id_cuenta: idCuenta,
  id_plan: idPlan,
  codigo_empresa: codigoEmpresa,
  codigo_plan: 'GENERAL',
  codigo_cuenta: '6361001',
  nombre_cuenta: 'Consumo eléctrico',
  codigo_pcge: '6361',
  descripcion_pcge: 'Energía eléctrica',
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

const cuentaNoPresupuestable: CuentaConsulta = {
  ...cuentaPresupuestable,
  id_cuenta: idCuentaNoPresupuestable,
  codigo_cuenta: '1041001',
  nombre_cuenta: 'Banca operativa',
  presupuestable: false,
  requiere_centro: false,
};

const centroAdm: CentroCosto = {
  codigo_centro: 'ADM',
  nombre_centro: 'Administración',
  codigo_centro_padre: null,
  estado_registro: 'A',
};

const centroInactivo: CentroCosto = {
  codigo_centro: 'INA',
  nombre_centro: 'Inactivo',
  codigo_centro_padre: null,
  estado_registro: 'I',
};

const resultadoHu102: EjecucionMensual = {
  codigo_empresa: codigoEmpresa,
  id_plan: idPlan,
  codigo_plan: 'GENERAL',
  id_presupuesto: 'e146cae0-8bda-4a00-8d81-5169bc0c437b',
  codigo_presupuesto: 'PRE-2026-V1',
  anio: 2026,
  mes: 1,
  codigo_moneda: 'PEN',
  simbolo_moneda: 'S/',
  id_cuenta: idCuenta,
  codigo_cuenta: '6361001',
  nombre_cuenta: 'Consumo eléctrico',
  naturaleza: 'D',
  codigo_centro: 'ADM',
  nombre_centro: 'Administración',
  tiene_asignacion: true,
  presupuestado: '1000.00',
  ejecutado: '100.00',
  diferencia: '900.00',
  cantidad_movimientos: 1,
  origen_ejecucion: 'DATOS_DEMO_PRECARGADOS',
  fuente_ejecucion: 'f2.f2t_asiento_cab / f2.f2t_asiento_det',
  informativa: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listarCuentasPlan).mockResolvedValue({
    exito: true,
    pagina: {
      total: 2,
      pagina: 1,
      tamano_pagina: 100,
      total_paginas: 1,
      resultados: [cuentaPresupuestable, cuentaNoPresupuestable],
    },
  });
  vi.mocked(listarCentrosCosto).mockResolvedValue({
    exito: true,
    datos: [centroAdm, centroInactivo],
  });
  vi.mocked(consultarEjecucionMensual).mockResolvedValue({
    exito: true,
    datos: resultadoHu102,
  });
});

describe('EjecucionPresupuestal', () => {
  it('filtra cuentas presupuestables y centros activos y muestra el comparativo mensual HU10.2', async () => {
    render(
      <EjecucionPresupuestal
        codigoEmpresa={codigoEmpresa}
        razonSocial="Empresa Demo S.A.C."
        idPlan={idPlan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByRole('option', {
      name: /6361001 · Consumo eléctrico/,
    });
    expect(
      screen.queryByRole('option', { name: /1041001/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /INA/ }),
    ).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Cuenta presupuestable' }),
      { target: { value: idCuenta } },
    );
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Centro de costo' }),
      { target: { value: 'ADM' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Consultar ejecución' }),
    );

    await waitFor(() => {
      expect(consultarEjecucionMensual).toHaveBeenCalledWith(
        codigoEmpresa,
        idPlan,
        {
          id_cuenta: idCuenta,
          codigo_centro: 'ADM',
          anio: 2026,
          mes: 1,
        },
        expect.any(AbortSignal),
      );
    });

    expect(
      await screen.findByText(/Origen: Datos de demostración precargados/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/f2\.f2t_asiento_cab \/ f2\.f2t_asiento_det/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Consulta informativa/)).toBeInTheDocument();
    expect(screen.getByText('S/ 1,000.00')).toBeInTheDocument();
    expect(screen.getByText('S/ 100.00')).toBeInTheDocument();
    expect(screen.getByText('S/ 900.00')).toBeInTheDocument();
    expect(screen.getByText('10.0% ejecutado')).toBeInTheDocument();
    expect(screen.getByText('Saldo disponible')).toBeInTheDocument();
  });

  it('distingue cero confirmado (0.00 sin movimientos) de fuente no disponible (503)', async () => {
    vi.mocked(consultarEjecucionMensual)
      .mockResolvedValueOnce({
        exito: true,
        datos: {
          ...resultadoHu102,
          mes: 3,
          tiene_asignacion: false,
          presupuestado: '0.00',
          ejecutado: '0.00',
          diferencia: '0.00',
          cantidad_movimientos: 0,
        },
      })
      .mockResolvedValueOnce({
        exito: false,
        codigo: 'EJECUCION_NO_DISPONIBLE',
        mensaje:
          'La fuente de ejecución mensual no está disponible en la base de datos.',
      });

    render(
      <EjecucionPresupuestal
        codigoEmpresa={codigoEmpresa}
        razonSocial="Empresa Demo S.A.C."
        idPlan={idPlan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByRole('option', {
      name: /6361001 · Consumo eléctrico/,
    });
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Cuenta presupuestable' }),
      { target: { value: idCuenta } },
    );
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Centro de costo' }),
      { target: { value: 'ADM' } },
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Mes' }), {
      target: { value: '3' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Consultar ejecución' }),
    );

    expect(
      await screen.findByText('0 movimientos contabilizados (cero confirmado)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Sin asignación mensual')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Consultar ejecución' }),
    );

    expect(
      await screen.findByText('Fuente de ejecución no disponible'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'La fuente de ejecución mensual no está disponible en la base de datos.',
      ),
    ).toBeInTheDocument();
  });

  it('notifica sesión expirada cuando el backend responde 401', async () => {
    const onSesionExpirada = vi.fn();

    vi.mocked(consultarEjecucionMensual).mockResolvedValue({
      exito: false,
      codigo: 'SESION_REQUERIDA',
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado. Inicie sesión nuevamente.',
    });

    render(
      <EjecucionPresupuestal
        codigoEmpresa={codigoEmpresa}
        razonSocial="Empresa Demo S.A.C."
        idPlan={idPlan}
        codigoPlan="GENERAL"
        onSesionExpirada={onSesionExpirada}
      />,
    );

    await screen.findByRole('option', {
      name: /6361001 · Consumo eléctrico/,
    });
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Cuenta presupuestable' }),
      { target: { value: idCuenta } },
    );
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Centro de costo' }),
      { target: { value: 'ADM' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Consultar ejecución' }),
    );

    await waitFor(() => {
      expect(onSesionExpirada).toHaveBeenCalledTimes(1);
    });
  });
});
