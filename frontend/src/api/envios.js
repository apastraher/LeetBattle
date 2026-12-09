import { apiFetch } from './http.js';
async function request(path, { signal, body } = {}) {
  let response;
  try {
    response = await apiFetch(`/api/envios${path}`, {
      signal, credentials: 'same-origin', method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se ha podido conectar. Tu código se conserva. Comprueba tu conexión e inténtalo de nuevo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'No se han podido consultar tus envíos. Inténtalo de nuevo.');
    error.status = response.status;
    throw error;
  }
  return data;
}
export const getSubmissions = async (id, signal) => (await request(`?ejercicio_id=${encodeURIComponent(id)}`, { signal })).envios;
export const sendSubmission = async (body, signal) => (await request('', { body, signal })).envio;
