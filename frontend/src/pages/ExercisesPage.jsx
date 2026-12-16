import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getExercise, getExercises } from '../api/ejercicios.js';
import ExerciseDialog, { difficulties } from '../components/ExerciseDialog.jsx';
import SiteLayout from '../components/SiteLayout.jsx';

const number = new Intl.NumberFormat('es-ES');
const progressLabels = { resuelto: 'Resuelto', intentado: 'Intentado', sin_intentar: 'Sin intentar' };
const progressFilters = { por_resolver: 'Por resolver', ...progressLabels };
const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

export default function ExercisesPage({ user, onLogout }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const difficulty = Object.hasOwn(difficulties, params.get('dificultad')) ? params.get('dificultad') : '';
  const userId = user?.id;
  const requestedProgress = params.get('progreso');
  const progress = userId && Object.hasOwn(progressFilters, requestedProgress) ? requestedProgress : '';
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const dialogRef = useRef(null);
  const detailRequest = useRef(null);

  useEffect(() => {
    document.title = 'Ejercicios · LeetBattle';
    return () => detailRequest.current?.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getExercises(controller.signal)
      .then((value) => { if (!controller.signal.aborted) setExercises(value); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt, userId]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function openExercise(exercise) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setSelected(exercise);
    setDetailLoading(true);
    setDetailError('');
    if (!dialogRef.current.open) dialogRef.current.showModal();
    getExercise(exercise.id, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setSelected(value); })
      .catch((err) => { if (!controller.signal.aborted) setDetailError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
  }

  const search = normalize(query.trim());
  const filtered = exercises.filter((exercise) => (!difficulty || exercise.dificultad === difficulty)
    && (!progress || (progress === 'por_resolver' ? exercise.estado_personal !== 'resuelto' : exercise.estado_personal === progress))
    && (normalize(exercise.titulo).includes(search) || String(exercise.id) === query.trim()));

  return (
    <SiteLayout user={user} onLogout={onLogout}>
      <main id="contenido" className="exercises-content" tabIndex={-1}>
        <div className="catalog-heading">
          <div>
            <h1>Ejercicios</h1>
          </div>
        </div>
        <div className="catalog-layout">
          <aside className="catalog-sidebar" aria-label="Filtros de ejercicios">
            <fieldset className="difficulty-filters" disabled={loading || !!error}>
              <legend>Dificultad</legend>
              {[['', 'Todas'], ...Object.entries(difficulties)].map(([value, label]) => <label className="difficulty-option" key={value}>
                <input type="radio" name="dificultad" value={value} checked={difficulty === value} onChange={() => updateFilter('dificultad', value)} />
                <span className={value ? `difficulty difficulty-${value}` : ''}>{label}</span>
                {!loading && !error && <span className="difficulty-count">{number.format(value ? exercises.filter((exercise) => exercise.dificultad === value).length : exercises.length)}</span>}
              </label>)}
            </fieldset>
            {userId && <div className="catalog-progress-filter field">
              <label htmlFor="exercise-progress">Mi progreso</label>
              <select id="exercise-progress" value={progress} disabled={loading || !!error}
                onChange={event => updateFilter('progreso', event.target.value)}>
                <option value="">Todos los estados</option>
                {Object.entries(progressFilters).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>}
          </aside>
          <section className="catalog-panel" aria-label="Catálogo de ejercicios" aria-busy={loading}>
            <div className="catalog-toolbar">
              <div className="catalog-search field">
                <label htmlFor="exercise-search">Buscar ejercicios</label>
                <input id="exercise-search" type="search" value={query} onChange={(event) => updateFilter('q', event.target.value)} placeholder="Nombre o ID del ejercicio" />
              </div>
              {!loading && !error && <p className="catalog-results" role="status">{number.format(filtered.length)} de {number.format(exercises.length)} ejercicios</p>}
            </div>
            {loading ? <div className="catalog-message" role="status">Cargando ejercicios…</div>
              : error ? <div className="catalog-message"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt(attempt + 1)}>Volver a intentar</button></div>
                : filtered.length ? <div className="catalog-table-scroll" role="region" aria-label="Tabla de ejercicios" tabIndex={0}>
                  <table className="catalog-table">
                    <caption className="sr-only">Ejercicios disponibles y estadísticas de envíos en LeetBattle</caption>
                    <thead><tr><th scope="col">ID</th><th scope="col">Nombre</th><th scope="col">Envíos</th><th scope="col">Correctos</th><th scope="col">Dificultad</th></tr></thead>
                    <tbody>{filtered.map((exercise) => <tr key={exercise.id}>
                      <td className="exercise-id">{exercise.id}</td>
                      <th scope="row">
                        <button className="exercise-name" onClick={() => openExercise(exercise)}>{exercise.titulo}<span aria-hidden="true">→</span></button>
                        {userId && Object.hasOwn(progressLabels, exercise.estado_personal) &&
                          <span className={`exercise-progress exercise-progress-${exercise.estado_personal}`}>{progressLabels[exercise.estado_personal]}</span>}
                      </th>
                      <td>{number.format(exercise.envios)}</td>
                      <td>{number.format(exercise.correctos)}</td>
                      <td><span className={`difficulty difficulty-${exercise.dificultad}`}>{difficulties[exercise.dificultad]}</span></td>
                    </tr>)}</tbody>
                  </table>
                </div>
                  : <div className="catalog-message"><h2>{exercises.length ? 'No hay coincidencias' : 'Todavía no hay ejercicios'}</h2>
                    {exercises.length > 0 && <p>Prueba con otro nombre o cambia los filtros.</p>}
                    {(query || difficulty || progress) && <button className="secondary-button" onClick={() => setParams({}, { replace: true })}>Limpiar filtros</button>}
                  </div>}
            <div className="catalog-footnote">
              <p>Ejercicios adaptados de ¡Acepta el reto! · Dificultad estimada por LeetBattle.</p>
            </div>
          </section>
        </div>
      </main>
      <ExerciseDialog dialogRef={dialogRef} exercise={selected} loading={detailLoading} error={detailError} onRetry={() => openExercise(selected)} />
    </SiteLayout>
  );
}
