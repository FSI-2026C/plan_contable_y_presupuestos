import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import * as api from '../../api/administracion';
import { useSesion } from '../../contexto/useSesion';
import { GestionEmpresas } from './GestionEmpresas';
import { GestionUsuarios } from './GestionUsuarios';
import { GestionAsignaciones } from './GestionAsignaciones';

vi.mock('../../api/administracion', () => ({
  listarEmpresasAdmin: vi.fn(),
  crearEmpresaAdmin: vi.fn(),
  editarEmpresaAdmin: vi.fn(),
  listarUsuariosAdmin: vi.fn(),
  crearUsuarioAdmin: vi.fn(),
  editarUsuarioAdmin: vi.fn(),
  listarAsignacionesAdmin: vi.fn(),
  crearAsignacionAdmin: vi.fn(),
  editarAsignacionAdmin: vi.fn(),
}));
vi.mock('../../contexto/useSesion', () => ({ useSesion: vi.fn() }));

const invalidarSesion = vi.fn();
const refrescarSesion = vi.fn();
const empresa = {
  codigo_empresa: 'E1',
  ruc: '12345678901',
  razon_social: 'Empresa inicial',
  empresa_prueba: 'S' as const,
  estado_registro: 'A' as const,
};
const usuario = {
  codigo_usuario: 'U1',
  nombre_usuario: 'usuario',
  nombre_completo: 'Nombre inicial',
  correo: null,
  rol_usuario: 'USR' as const,
  estado_registro: 'A' as const,
};
const asignacion = {
  codigo_usuario: 'U1',
  codigo_empresa: 'E1',
  estado_registro: 'A' as const,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useSesion).mockReturnValue({
    usuario: null,
    empresas: [],
    empresaSeleccionada: null,
    planes: [],
    planSeleccionado: null,
    cargando: false,
    error: null,
    iniciarSesion: vi.fn(),
    cerrarSesion: vi.fn(),
    seleccionarEmpresa: vi.fn(),
    seleccionarPlan: vi.fn(),
    invalidarSesion,
    refrescarSesion,
  });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.mocked(api.listarEmpresasAdmin).mockResolvedValue({
    exito: true,
    datos: [empresa],
  });
  vi.mocked(api.listarUsuariosAdmin).mockResolvedValue({
    exito: true,
    datos: [usuario],
  });
  vi.mocked(api.listarAsignacionesAdmin).mockResolvedValue({
    exito: true,
    datos: [asignacion],
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('edita empresa sin modificar su codigo y refresca el contexto', async () => {
  vi.mocked(api.editarEmpresaAdmin).mockResolvedValue({ exito: true });
  render(<GestionEmpresas />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Editar empresa E1' }),
  );
  expect(screen.getByLabelText('Código de empresa')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Razón social'), {
    target: { value: 'Empresa corregida' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar empresa' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Empresa actualizada.',
  );
  expect(api.editarEmpresaAdmin).toHaveBeenCalledWith(
    'E1',
    expect.objectContaining({
      razon_social: 'Empresa corregida',
      estado_registro: 'A',
    }),
  );
  await waitFor(() => expect(refrescarSesion).toHaveBeenCalled());
});

it('desactiva y reactiva la empresa conservando su registro', async () => {
  vi.mocked(api.editarEmpresaAdmin).mockResolvedValue({ exito: true });
  vi.mocked(api.listarEmpresasAdmin)
    .mockResolvedValueOnce({ exito: true, datos: [empresa] })
    .mockResolvedValueOnce({
      exito: true,
      datos: [{ ...empresa, estado_registro: 'I' }],
    })
    .mockResolvedValue({ exito: true, datos: [empresa] });
  render(<GestionEmpresas />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Desactivar empresa E1' }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: 'Activar empresa E1' }),
  );
  await screen.findByRole('button', { name: 'Desactivar empresa E1' });
  expect(api.editarEmpresaAdmin).toHaveBeenNthCalledWith(1, 'E1', {
    estado_registro: 'I',
  });
  expect(api.editarEmpresaAdmin).toHaveBeenNthCalledWith(2, 'E1', {
    estado_registro: 'A',
  });
});

it('edita el rol sin obligar a cambiar la contrasena existente', async () => {
  vi.mocked(api.editarUsuarioAdmin).mockResolvedValue({ exito: true });
  render(<GestionUsuarios />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Editar usuario U1' }),
  );
  fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'ADM' } });
  expect(screen.getByLabelText('Contraseña')).not.toBeRequired();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Usuario actualizado.',
  );
  const datos = vi.mocked(api.editarUsuarioAdmin).mock.calls[0]?.[1];
  expect(datos).toMatchObject({ rol_usuario: 'ADM', estado_registro: 'A' });
  expect(datos).not.toHaveProperty('contrasena');
});

it('revoca y reactiva el acceso mediante PATCH', async () => {
  vi.mocked(api.editarAsignacionAdmin).mockResolvedValue({ exito: true });
  vi.mocked(api.listarAsignacionesAdmin)
    .mockResolvedValueOnce({ exito: true, datos: [asignacion] })
    .mockResolvedValueOnce({
      exito: true,
      datos: [{ ...asignacion, estado_registro: 'I' }],
    })
    .mockResolvedValue({ exito: true, datos: [asignacion] });
  render(<GestionAsignaciones />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Revocar acceso de U1 a E1' }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: 'Reactivar acceso de U1 a E1' }),
  );
  await screen.findByRole('button', { name: 'Revocar acceso de U1 a E1' });
  expect(api.editarAsignacionAdmin).toHaveBeenNthCalledWith(1, 'U1', 'E1', 'I');
  expect(api.editarAsignacionAdmin).toHaveBeenNthCalledWith(2, 'U1', 'E1', 'A');
});

it('no muestra exito ni cambia el estado si falla una revocacion', async () => {
  vi.mocked(api.editarAsignacionAdmin).mockResolvedValue({
    exito: false,
    mensaje: 'Servicio indisponible',
  });
  render(<GestionAsignaciones />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Revocar acceso de U1 a E1' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Servicio indisponible',
  );
  expect(screen.queryByRole('status')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Revocar acceso de U1 a E1' }),
  ).toBeEnabled();
});

it('cancela la operacion si no se confirma', async () => {
  vi.mocked(window.confirm).mockReturnValue(false);
  render(<GestionEmpresas />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Desactivar empresa E1' }),
  );
  expect(api.editarEmpresaAdmin).not.toHaveBeenCalled();
});

it('invalida el contexto si vence la sesion en administracion', async () => {
  vi.mocked(api.listarEmpresasAdmin).mockResolvedValue({
    exito: false,
    mensaje: 'Inicie sesión',
    sesionVencida: true,
  });
  render(<GestionEmpresas />);
  await waitFor(() => expect(invalidarSesion).toHaveBeenCalled());
});
