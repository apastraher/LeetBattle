import { apiFetch } from './http.js';
export async function rankingRequest(path, { signal } = {}) {
  let response;
  try {
    response = await apiFetch(`/api/${path}`, {
      signal, credentials: 'same-origin',
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'No se han podido cargar los datos. Inténtalo de nuevo.');
  return data;
}
