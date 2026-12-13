import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiCuentas from '../api/cuentas';
import { CuentasContables } from './CuentasContables';

vi.mock('../api/cuentas', () => ({
  listarCuentasPlan: vi.fn(),
  consultarCuentaPlan: vi.fn(),
}));

const cuentaEjemplo: apiCuentas.CuentaConsulta = {
  id_cuenta: '11111111-1111-1111-1111-111111111111',
  id_plan: '22222222-2222-2222-2222-222222222222',
  codigo_empresa: 'EMP-DEMO',
  codigo_plan: 'GENERAL',
  codigo_cuenta: '6211001',
  nombre_cuenta: 'Sueldos y salarios administrativos',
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
};

describe('Catálogo y consulta de cuentas (HU03.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiCuentas.listarCuentasPlan).mockResolvedValue({
      exito: true,
      pagina: {
        total: 2,
        pagina: 1,
        tamano_pagina: 25,
        total_paginas: 2,
        resultados: [cuentaEjemplo],
      },
    });
  });

  it('muestra el listado paginado y permite navegar entre páginas', async () => {
    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    expect(
      await screen.findByText('Sueldos y salarios administrativos'),
    ).toBeInTheDocument();
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    vi.mocked(apiCuentas.listarCuentasPlan).mockResolvedValueOnce({
      exito: true,
      pagina: {
        total: 2,
        pagina: 2,
        tamano_pagina: 25,
        total_paginas: 2,
        resultados: [
          {
            ...cuentaEjemplo,
            id_cuenta: '33333333-3333-3333-3333-333333333333',
            codigo_cuenta: '6352001',
            nombre_cuenta: 'Alquiler de oficinas',
            codigo_pcge: '6352',
            descripcion_pcge: 'Edificaciones',
          },
        ],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Alquiler de oficinas')).toBeInTheDocument();
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  });

  it('aplica búsqueda y filtros enviando los parámetros esperados', async () => {
    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByText('Sueldos y salarios administrativos');

    fireEvent.change(screen.getByLabelText('Buscar cuenta contable'), {
      target: { value: '6211' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar cuentas por estado'), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar por imputabilidad'), {
      target: { value: 'SI' },
    });

    await waitFor(() => {
      expect(apiCuentas.listarCuentasPlan).toHaveBeenLastCalledWith(
        'EMP-DEMO',
        cuentaEjemplo.id_plan,
        {
          buscar: '6211',
          estado_registro: 'A',
          imputable: true,
          pagina: 1,
          tamano_pagina: 25,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it('consulta el detalle distinguiendo UUID, código de cuenta y base PCGE', async () => {
    vi.mocked(apiCuentas.consultarCuentaPlan).mockResolvedValue({
      exito: true,
      cuenta: cuentaEjemplo,
    });

    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByText('Sueldos y salarios administrativos');
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(
      await screen.findByText(cuentaEjemplo.id_cuenta),
    ).toBeInTheDocument();
    expect(screen.getByText(/· Sueldos y salarios$/)).toBeInTheDocument();
  });

  it('maneja estado vacío, error y vencimiento de sesión', async () => {
    const onSesionExpirada = vi.fn();

    vi.mocked(apiCuentas.listarCuentasPlan).mockResolvedValueOnce({
      exito: true,
      pagina: {
        total: 0,
        pagina: 1,
        tamano_pagina: 25,
        total_paginas: 1,
        resultados: [],
      },
    });

    const { rerender } = render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
        onSesionExpirada={onSesionExpirada}
      />,
    );

    expect(
      await screen.findByText(/No se encontraron cuentas contables/),
    ).toBeInTheDocument();

    vi.mocked(apiCuentas.listarCuentasPlan).mockResolvedValueOnce({
      exito: false,
      sesionExpirada: true,
      mensaje: 'Su sesión ha expirado.',
    });

    rerender(
      <CuentasContables
        codigoEmpresa="EMP-02"
        razonSocial="Empresa Dos"
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
        onSesionExpirada={onSesionExpirada}
      />,
    );

    await waitFor(() => {
      expect(onSesionExpirada).toHaveBeenCalledTimes(1);
    });
  });
});
