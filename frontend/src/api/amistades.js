import { apiFetch } from './http.js';

export const friendsChangedEvent = 'leetbattle:friends-changed';
export function friendsChanged() { window.dispatchEvent(new Event(friendsChangedEvent)); }

export async function friendsRequest(path = '', { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await apiFetch(`/api/amistades${path}`, { method, signal, credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se puede conectar. Vuelve a intentarlo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message || 'El servicio no está disponible.'), { status: response.status });
  return data;
}
