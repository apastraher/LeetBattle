import { apiFetch } from './http.js';
export async function getDailyChallenge(signal) {
  let response;
  try {
    response = await apiFetch('/api/ejercicios/reto-diario', { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se ha podido cargar el reto. Comprueba tu conexión e inténtalo de nuevo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'No se ha podido cargar el reto diario. Inténtalo de nuevo.');
  return data.reto;
}

async function getExercisesData(path, signal) {
  let response;
  try {
    response = await apiFetch(`/api/ejercicios${path}`, { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se han podido cargar los ejercicios. Comprueba tu conexión e inténtalo de nuevo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'No se han podido cargar los ejercicios. Inténtalo de nuevo.');
  return data;
}

export async function getExercises(signal) {
  return (await getExercisesData('', signal)).ejercicios;
}

export async function getExercise(id, signal) {
  return (await getExercisesData(`/${encodeURIComponent(id)}`, signal)).ejercicio;
}
