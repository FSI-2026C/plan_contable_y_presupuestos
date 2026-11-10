import { useEffect, useState } from 'react';
import { consultarEstado } from '../api/estado';

type EstadoPantalla = 'cargando' | 'disponible' | 'no_disponible';

const mensajes: Record<EstadoPantalla, string> = {
  cargando: 'Comprobando conexión con el servidor…',
  disponible: 'Backend y base de datos disponibles.',
  no_disponible:
    'No se pudo verificar la conexión. Revisa que los servicios estén iniciados.',
};

export function Inicio() {
  const [estado, establecerEstado] = useState<EstadoPantalla>('cargando');

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarConexion() {
      try {
        const resultado = await consultarEstado(controlador.signal);

        if (!controlador.signal.aborted) {
          establecerEstado(resultado.estado);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error('Failed to initialize connection status', error);
          establecerEstado('no_disponible');
        }
      }
    }

    void comprobarConexion();

    return () => controlador.abort();
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="mb-2 font-medium text-[#7d0b14]">Grupo 01C · Módulo I</p>
      <h1 className="text-3xl font-bold">Plan contable y presupuestos</h1>
      <p className="mt-4 text-slate-600">
        Base inicial del proyecto. Las funciones contables se incorporarán en
        las siguientes entregas.
      </p>
      <p
        role="status"
        className="mt-8 rounded-lg border border-slate-200 bg-white p-4"
      >
        {mensajes[estado]}
      </p>
    </main>
  );
}
