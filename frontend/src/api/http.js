export const sessionExpiredEvent = 'leetbattle:session-expired';

// Los errores de credenciales del acceso no invalidan la sesión de la interfaz.
export async function apiFetch(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401 && !options?.signal?.aborted && !url.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event(sessionExpiredEvent));
  }
  return response;
}
