import { apiFetch } from './http.js';
export const editorDefaults = { fontSize: 16, tabSize: 4, lineWrapping: true, autocomplete: true, lineNumbers: true, layout: 'right', editorWidth: 52.5, rivalNotifications: true };

export async function profileRequest(path = '', body, signal) {
  let response;
  try {
    response = await apiFetch(`/api/perfil${path}`, { method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin', signal, headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'No se han podido cargar los datos del perfil.');
  return data;
}
