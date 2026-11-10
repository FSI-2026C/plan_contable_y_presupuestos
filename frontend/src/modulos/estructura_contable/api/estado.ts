import { cliente } from '../../../compartido/api/cliente';

export type ResultadoEstado =
  { estado: 'disponible' } | { estado: 'no_disponible'; mensaje: string };

/** Query the backend readiness endpoint and handle transport failures. */
export async function consultarEstado(
  signal?: AbortSignal,
): Promise<ResultadoEstado> {
  try {
    const { data, response } = await cliente.GET('/api/v1/estado/', { signal });

    if (!response.ok || data?.estado !== 'disponible') {
      return {
        estado: 'no_disponible',
        mensaje: 'El servicio no está disponible. Intenta nuevamente.',
      };
    }

    return { estado: 'disponible' };
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    console.error('Failed to query backend readiness', error);

    return {
      estado: 'no_disponible',
      mensaje: 'No se pudo conectar con el servidor.',
    };
  }
}
