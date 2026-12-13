import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiCentros from '../api/centrosCosto';
import { CentrosCosto } from './CentrosCosto';

vi.mock('../api/centrosCosto', () => ({
  listarCentrosCosto: vi.fn(),
  consultarCentroCosto: vi.fn(),
  crearCentroCosto: vi.fn(),
  actualizarCentroCosto: vi.fn(),
}));

const centrosIniciales: apiCentros.CentroCosto[] = [
  {
    codigo_centro: 'ADM',
    nombre_centro: 'Administración',
    codigo_centro_padre: null,
    estado_registro: 'A',
  },
  {
    codigo_centro: 'LOG-ANT',
    nombre_centro: 'Logística Antigua',
    codigo_centro_padre: 'ADM',
    estado_registro: 'I',
  },
];

describe('Maestro de Centros de Costo (HU05.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiCentros.listarCentrosCosto).mockResolvedValue({
      exito: true,
      datos: centrosIniciales,
    });
  });

  it('muestra centros activos e inactivos y permite filtrar por estado', async () => {
    render(
      <CentrosCosto
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        esAdministrador={true}
      />,
    );

    expect(await screen.findByText('Administración')).toBeInTheDocument();
    expect(screen.getByText('Logística Antigua')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar por estado'), {
      target: { value: 'I' },
    });

    expect(screen.queryByText('Administración')).not.toBeInTheDocument();
    expect(screen.getByText('Logística Antigua')).toBeInTheDocument();
  });

  it('muestra estado vacío y estado de error al listar', async () => {
    vi.mocked(apiCentros.listarCentrosCosto).mockResolvedValueOnce({
      exito: true,
      datos: [],
    });

    const { rerender } = render(
      <CentrosCosto
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        esAdministrador={false}
      />,
    );

    expect(
      await screen.findByText(/No hay centros de costo registrados/),
    ).toBeInTheDocument();

    vi.mocked(apiCentros.listarCentrosCosto).mockResolvedValueOnce({
      exito: false,
      mensaje: 'No se pudo consultar el maestro de centros.',
    });

    rerender(
      <CentrosCosto
        codigoEmpresa="EMP-02"
        razonSocial="Empresa Dos"
        esAdministrador={false}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo consultar el maestro de centros.',
    );
  });

  it('permite consultar detalle, editar e inactivar con confirmación para ADM', async () => {
    vi.mocked(apiCentros.consultarCentroCosto).mockResolvedValue({
      exito: true,
      dato: centrosIniciales[0]!,
    });
    vi.mocked(apiCentros.actualizarCentroCosto)
      .mockResolvedValueOnce({
        exito: true,
        dato: {
          ...centrosIniciales[0]!,
          nombre_centro: 'Administración Central',
        },
      })
      .mockResolvedValueOnce({
        exito: true,
        dato: {
          ...centrosIniciales[0]!,
          nombre_centro: 'Administración Central',
          estado_registro: 'I',
        },
      });

    render(
      <CentrosCosto
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        esAdministrador={true}
      />,
    );

    await screen.findByText('Administración');
    const botonesConsultar = screen.getAllByRole('button', {
      name: 'Consultar',
    });

    fireEvent.click(botonesConsultar[0]!);

    expect(await screen.findByText('ADM · Administración')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar centro' }));
    fireEvent.change(screen.getByLabelText('Nombre del centro'), {
      target: { value: 'Administración Central' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Centro de costo ADM actualizado correctamente.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Inactivar centro' }));
    expect(
      screen.getByText(/¿Confirmas inactivar el centro ADM\?/),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar inactivación' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Centro ADM marcado como inactivo.',
    );
  });

  it('permite crear un centro y muestra errores de validación del backend', async () => {
    vi.mocked(apiCentros.crearCentroCosto).mockResolvedValueOnce({
      exito: false,
      mensaje: 'Ya existe un centro con este código en la empresa.',
    });

    render(
      <CentrosCosto
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        esAdministrador={true}
      />,
    );

    await screen.findByText('Administración');

    fireEvent.change(screen.getByLabelText('Código de centro'), {
      target: { value: 'ADM' },
    });
    fireEvent.change(screen.getByLabelText('Nombre del centro'), {
      target: { value: 'Duplicado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar centro' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un centro con este código en la empresa.',
    );
  });

  it('oculta acciones de mantenimiento para usuarios con rol USR', async () => {
    render(
      <CentrosCosto
        codigoEmpresa="EMP-DEMO"
        razonSocial="Empresa Demo S.A.C."
        esAdministrador={false}
      />,
    );

    await screen.findByText('Administración');

    expect(
      screen.queryByRole('button', { name: 'Registrar centro' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        /Modo consulta \(solo rol ADM puede modificar centros\)/,
      ),
    ).toBeInTheDocument();
  });
});
