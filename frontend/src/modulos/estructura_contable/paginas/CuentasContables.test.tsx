import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiCuentas from '../api/cuentas';
import { CuentasContables } from './CuentasContables';

vi.mock('../api/cuentas', () => ({
  listarCuentasPlan: vi.fn(),
  consultarCuentaPlan: vi.fn(),
  listarCatalogoPcge: vi.fn(),
  crearCuentaPlan: vi.fn(),
  modificarCuentaPlan: vi.fn(),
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

describe('Catálogo y edición de cuentas (HU03.2, HU04.3)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(apiCuentas.listarCatalogoPcge).mockResolvedValue({
      exito: true,
      nodos: [
        {
          codigo_pcge: '6211',
          descripcion: 'Sueldos y salarios',
          codigo_padre: '621',
          es_hoja: true,
        },
      ],
    });
    vi.mocked(apiCuentas.listarCuentasPlan).mockImplementation(
      async (_empresa, _plan, filtros) => ({
        exito: true,
        pagina: {
          total: filtros?.imputable === false ? 0 : 2,
          pagina: filtros?.pagina ?? 1,
          tamano_pagina: filtros?.tamano_pagina ?? 25,
          total_paginas: filtros?.imputable === false ? 1 : 2,
          resultados: filtros?.imputable === false ? [] : [cuentaEjemplo],
        },
      }),
    );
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

  it('permite a ADM registrar una cuenta con referencia PCGE y muestra validaciones', async () => {
    vi.mocked(apiCuentas.crearCuentaPlan).mockResolvedValueOnce({
      exito: true,
      cuenta: {
        ...cuentaEjemplo,
        codigo_cuenta: '6211002',
        nombre_cuenta: 'Gratificaciones',
      },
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

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Registrar cuenta' }),
      ).toBeEnabled(),
    );

    fireEvent.change(screen.getByLabelText('Referencia PCGE'), {
      target: { value: '6211' },
    });
    fireEvent.change(screen.getByLabelText('Código de cuenta'), {
      target: { value: '6211002' },
    });
    fireEvent.change(screen.getByLabelText('Nombre de cuenta'), {
      target: { value: 'Gratificaciones' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar cuenta' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cuenta 6211002 registrada correctamente.',
    );
  });

  it('edita solo nombre, padre y vigencia y conserva los campos inmutables', async () => {
    const padre = {
      ...cuentaEjemplo,
      id_cuenta: '44444444-4444-4444-4444-444444444444',
      codigo_cuenta: '621',
      nombre_cuenta: 'Gastos por naturaleza',
      imputable: false,
    };
    vi.mocked(apiCuentas.listarCuentasPlan).mockImplementation(
      async (_empresa, _plan, filtros) => ({
        exito: true,
        pagina: {
          total: filtros?.imputable === false ? 1 : 2,
          pagina: filtros?.pagina ?? 1,
          tamano_pagina: filtros?.tamano_pagina ?? 25,
          total_paginas: 1,
          resultados: filtros?.imputable === false ? [padre] : [cuentaEjemplo],
        },
      }),
    );
    vi.mocked(apiCuentas.modificarCuentaPlan).mockResolvedValue({
      exito: true,
      cuenta: {
        ...cuentaEjemplo,
        id_cuenta_padre: padre.id_cuenta,
        codigo_cuenta_padre: padre.codigo_cuenta,
        nombre_cuenta: 'Sueldos administrativos',
        fecha_inicio: '2026-02-01',
        fecha_fin: '2026-12-31',
      },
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
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Cuenta padre')).toBeEnabled(),
    );
    fireEvent.change(
      screen.getByLabelText('Nombre de cuenta', {
        selector: '#nombre-cuenta-editar',
      }),
      { target: { value: 'Sueldos administrativos' } },
    );
    fireEvent.change(screen.getByLabelText('Cuenta padre'), {
      target: { value: padre.id_cuenta },
    });
    fireEvent.change(screen.getByLabelText('Inicio de vigencia'), {
      target: { value: '2026-02-01' },
    });
    fireEvent.change(screen.getByLabelText('Fin de vigencia'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cuenta 6211001 actualizada correctamente.',
    );
    expect(apiCuentas.modificarCuentaPlan).toHaveBeenCalledWith(
      'EMP-DEMO',
      cuentaEjemplo.id_plan,
      cuentaEjemplo.id_cuenta,
      {
        nombre_cuenta: 'Sueldos administrativos',
        id_cuenta_padre: padre.id_cuenta,
        fecha_inicio: '2026-02-01',
        fecha_fin: '2026-12-31',
      },
    );
  });

  it('muestra el conflicto de edición y conserva el formulario abierto', async () => {
    vi.mocked(apiCuentas.modificarCuentaPlan).mockResolvedValue({
      exito: false,
      mensaje: 'La cuenta tiene movimientos y no puede modificarse.',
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
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La cuenta tiene movimientos y no puede modificarse.',
    );
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ofrece el alta a usuarios contables sin exigir rol ADM', async () => {
    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );

    await screen.findByText('Sueldos y salarios administrativos');

    expect(
      screen.queryByRole('button', { name: 'Registrar cuenta' }),
    ).toBeInTheDocument();
  });

  it('carga padres de la segunda pagina y bloquea el alta hasta terminar', async () => {
    const padre = {
      ...cuentaEjemplo,
      id_cuenta: 'padre-final',
      codigo_cuenta: '6211',
      nombre_cuenta: 'Padre de segunda pagina',
      imputable: false,
    };
    let resolver!: (resultado: apiCuentas.ResultadoListaCuentas) => void;
    vi.mocked(apiCuentas.listarCuentasPlan).mockImplementation(
      async (_empresa, _plan, filtros) => {
        if (filtros?.imputable === false) {
          if (filtros.pagina === 2) {
            return new Promise((resolve) => {
              resolver = resolve;
            });
          }

          return {
            exito: true,
            pagina: {
              total: 101,
              pagina: 1,
              tamano_pagina: 100,
              total_paginas: 2,
              resultados: Array.from({ length: 100 }, (_, indice) => ({
                ...padre,
                id_cuenta: `padre-${indice}`,
                codigo_cuenta: `${indice}`,
                nombre_cuenta: `Agrupadora ${indice}`,
              })),
            },
          };
        }

        return {
          exito: true,
          pagina: {
            total: 1,
            pagina: 1,
            tamano_pagina: 25,
            total_paginas: 1,
            resultados: [cuentaEjemplo],
          },
        };
      },
    );
    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Demo"
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );
    await waitFor(() => expect(resolver).toBeDefined());
    expect(
      screen.getByRole('button', { name: 'Registrar cuenta' }),
    ).toBeDisabled();
    await act(async () =>
      resolver({
        exito: true,
        pagina: {
          total: 101,
          pagina: 2,
          tamano_pagina: 100,
          total_paginas: 2,
          resultados: [padre],
        },
      }),
    );
    expect(
      screen.getByRole('option', { name: '6211 - Padre de segunda pagina' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Registrar cuenta' }),
    ).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Cuenta padre (opcional)'), {
      target: { value: padre.id_cuenta },
    });
    fireEvent.change(screen.getByLabelText('Referencia PCGE'), {
      target: { value: '6211' },
    });
    fireEvent.change(screen.getByLabelText('Código de cuenta'), {
      target: { value: '6211099' },
    });
    fireEvent.change(screen.getByLabelText('Nombre de cuenta'), {
      target: { value: 'Alta con padre final' },
    });
    vi.mocked(apiCuentas.crearCuentaPlan).mockResolvedValue({
      exito: false,
      mensaje: 'Fin de prueba',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar cuenta' }));
    await waitFor(() =>
      expect(apiCuentas.crearCuentaPlan).toHaveBeenCalledWith(
        'EMP-DEMO',
        cuentaEjemplo.id_plan,
        expect.objectContaining({ id_padre: padre.id_cuenta }),
      ),
    );
  });

  it('no habilita un selector incompleto si falla la segunda pagina', async () => {
    vi.mocked(apiCuentas.listarCuentasPlan).mockImplementation(
      async (_empresa, _plan, filtros) => {
        if (filtros?.imputable === false && filtros.pagina === 2) {
          return { exito: false, mensaje: 'Fallo segunda pagina' };
        }

        return {
          exito: true,
          pagina: {
            total: 101,
            pagina: 1,
            tamano_pagina: 100,
            total_paginas: filtros?.imputable === false ? 2 : 1,
            resultados: [cuentaEjemplo],
          },
        };
      },
    );
    render(
      <CuentasContables
        codigoEmpresa="EMP-DEMO"
        razonSocial="Demo"
        idPlan={cuentaEjemplo.id_plan}
        codigoPlan="GENERAL"
      />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fallo segunda pagina',
    );
    expect(
      screen.getByRole('button', { name: 'Registrar cuenta' }),
    ).toBeDisabled();
  });
});
