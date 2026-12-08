import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout.jsx';
import ExerciseStatement from '../components/ExerciseStatement.jsx';
import { difficulties } from '../components/ExerciseDialog.jsx';
import SubmissionResult, { verdictLabels, verdictTone } from '../components/SubmissionResult.jsx';
import { getExercise } from '../api/ejercicios.js';
import { getSubmissions, sendSubmission } from '../api/envios.js';
import PracticePanels from '../components/PracticePanels.jsx';
import EditorHelp from '../components/EditorHelp.jsx';
import { editorDefaults, profileRequest } from '../api/perfil.js';

const JavaEditor = lazy(() => import('../components/JavaEditor.jsx'));
const initialCode = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        // Escribe aquí tu solución.
    }
}
`;
const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' });

function PracticeWorkspace({ exercise, user }) {
  const storageKey = `leetbattle:borrador:${user?.id || 'invitado'}:${exercise.id}:java`;
  const [draft] = useState(() => {
    try { return { code: localStorage.getItem(storageKey) ?? localStorage.getItem(`leetbattle:borrador:invitado:${exercise.id}:java`) ?? initialCode, saved: true }; }
    catch { return { code: initialCode, saved: false }; }
  });
  const [code, setCode] = useState(draft.code);
  const [saved, setSaved] = useState(draft.saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(!!user);
  const [preferences, setPreferences] = useState(user ? null : editorDefaults);
  const [preferencesError, setPreferencesError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const sending = useRef(null);
  const refresh = useRef(null);
  const resultRef = useRef(null);
  const returnQuery = `?volver=${encodeURIComponent(`/ejercicios/${exercise.id}`)}`;

  useEffect(() => () => sending.current?.abort(), []);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setPreferencesError('');
    profileRequest('', undefined, controller.signal).then(({ profile }) => setPreferences(profile.editor))
      .catch((err) => { if (!controller.signal.aborted) setPreferencesError(err.message); });
    return () => controller.abort();
  }, [user?.id, attempt]);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    let timer;
    async function load() {
      setHistoryError('');
      try {
        const values = await getSubmissions(exercise.id, controller.signal);
        if (controller.signal.aborted) return;
        setSubmissions(values);
        if (values.some((item) => item.veredicto === 'pendiente')) timer = setTimeout(load, 1500);
      } catch (err) {
        if (!controller.signal.aborted) setHistoryError(err.message);
      } finally { if (!controller.signal.aborted) setHistoryLoading(false); }
    }
    refresh.current = () => { clearTimeout(timer); timer = setTimeout(load, 0); };
    load();
    return () => { controller.abort(); clearTimeout(timer); refresh.current = null; };
  }, [exercise.id, user?.id, attempt]);

  function changeCode(value) {
    setCode(value);
    try { localStorage.setItem(storageKey, value); setSaved(true); }
    catch { setSaved(false); }
  }
  async function submit(event) {
    event?.preventDefault();
    if (!user || !exercise.evaluacion_habilitada || sending.current || !code.trim() || submissions.some((item) => item.veredicto === 'pendiente')) return;
    const controller = new AbortController();
    sending.current = controller;
    setBusy(true);
    setError('');
    try {
      const submission = await sendSubmission({ ejercicio_id: exercise.id, lenguaje: 'java', codigo: code }, controller.signal);
      if (controller.signal.aborted) return;
      setSubmissions((items) => [submission, ...items.filter((item) => item.id !== submission.id)].slice(0, 20));
      setSelectedId(null);
      resultRef.current?.focus();
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    } finally {
      if (!controller.signal.aborted) { sending.current = null; setBusy(false); refresh.current?.(); }
    }
  }
  const pending = submissions.some((item) => item.veredicto === 'pendiente');
  const selected = submissions.find((item) => item.id === selectedId) || submissions[0];

  if (!preferences) return <div className="workspace-panel catalog-message">{preferencesError ? <><p className="form-error" role="alert">{preferencesError}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Cargar preferencias de nuevo</button></> : <p role="status">Cargando tus preferencias del editor…</p>}</div>;

  return <>
    <PracticePanels userId={user?.id} preferences={preferences} renderStatement={(handle) => (
      <section className="workspace-panel statement-panel" aria-labelledby="statement-title">
        <div className="workspace-panel-heading"><div className="panel-title">{handle}<h2 id="statement-title">Enunciado</h2></div><span>Ejercicio #{exercise.id}</span></div>
        <div className="statement-body"><ExerciseStatement exercise={exercise} /></div>
      </section>
    )} renderSolution={(handle) => (
      <div className="solution-column">
        <section className="workspace-panel" aria-labelledby="solution-title">
          <div className="workspace-panel-heading"><div className="panel-title">{handle}<h2 id="solution-title">Tu solución</h2></div><span className="editor-language">Java 21</span></div>
          <div className="editor-filebar"><span>Main.java</span><span>{saved ? 'Borrador en este navegador' : 'Borrador sin guardar'}</span></div>
          <Suspense fallback={<p className="catalog-message" role="status">Cargando editor…</p>}>
            <JavaEditor initialValue={draft.code} onChange={changeCode} onSubmit={submit} preferences={preferences} />
          </Suspense>
          <form onSubmit={submit} className="editor-actions" aria-busy={busy}>
            <p id="editor-help">Tab añade sangría o completa una sugerencia. Para salir del editor, pulsa Esc y después Tab. Usa la clase <code>Main</code> y la entrada y salida estándar.</p>
            <EditorHelp />
            {exercise.evaluacion_habilitada && <p className="execution-limits">2 s por prueba · 256 MiB · Código hasta 32 KiB</p>}
            {!saved && <p className="draft-warning" role="status">El navegador no permite guardar el borrador. Copia tu código antes de salir.</p>}
            {!exercise.evaluacion_habilitada && <p className="practice-notice">Puedes preparar tu solución. La evaluación de este ejercicio estará disponible próximamente.</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="editor-submit-row">
              {user && exercise.evaluacion_habilitada ? <>
                <span>{pending ? 'Evaluando tu último envío…' : 'Se comprobarán ejemplos y pruebas privadas.'}</span>
                <button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy || pending || historyLoading || !!historyError || !code.trim()}>{busy ? 'Enviando…' : pending ? 'Esperando resultado…' : 'Enviar solución'}<span aria-hidden="true"> →</span></button>
              </> : !user ? <><span>Guarda tus envíos y consulta tus resultados.</span><Link className="secondary-button" to={`/iniciar-sesion${returnQuery}`}>Iniciar sesión para enviar</Link></> : <span>Tu borrador se conserva mientras preparas la solución.</span>}
            </div>
          </form>
        </section>
        <div className="workspace-panel result-panel" ref={resultRef} tabIndex={-1}>
          <SubmissionResult submission={selected} />
          {historyError && <div className="history-error"><p className="form-error" role="alert">{historyError}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Actualizar envíos</button></div>}
        </div>
      </div>
    )} />
    {user && <section className="workspace-panel submission-history" aria-labelledby="history-title" aria-busy={historyLoading}>
      <div className="workspace-panel-heading"><h2 id="history-title">Tus últimos envíos</h2><span>En este ejercicio</span></div>
      {historyLoading ? <p className="history-empty" role="status">Cargando tus envíos…</p>
        : submissions.length ? <div className="catalog-table-scroll" role="region" aria-label="Historial de envíos" tabIndex={0}>
          <table className="catalog-table submissions-table"><caption className="sr-only">Tus últimos veinte envíos de este ejercicio</caption>
            <thead><tr><th scope="col">Envío</th><th scope="col">Fecha</th><th scope="col">Lenguaje</th><th scope="col">Resultado</th></tr></thead>
            <tbody>{submissions.map((item) => <tr key={item.id} className={selected?.id === item.id ? 'submission-selected' : undefined}>
              <th scope="row"><button className="text-link" onClick={() => { setSelectedId(item.id); resultRef.current?.focus(); }}>#{item.id}<span className="sr-only"> Ver resultado</span></button></th>
              <td><time dateTime={item.enviado_en}>{date.format(new Date(item.enviado_en))}</time></td><td>Java 21</td>
              <td className={`verdict-${verdictTone(item.veredicto)}`}>{verdictLabels[item.veredicto]}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="history-empty">Todavía no has enviado una solución para este ejercicio.</p>}
    </section>}
  </>;
}

export default function PracticePage({ user, onLogout }) {
  const { id } = useParams();
  const [exercise, setExercise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setExercise(null);
    document.title = 'Resolver ejercicio · LeetBattle';
    getExercise(id, controller.signal)
      .then((value) => { if (!controller.signal.aborted) { setExercise(value); document.title = `${value.titulo} · LeetBattle`; } })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, attempt]);
  return <SiteLayout user={user} onLogout={onLogout}>
    <main id="contenido" className="exercises-content practice-content" tabIndex={-1}>
      <nav className="practice-breadcrumb" aria-label="Ruta del ejercicio"><Link to="/ejercicios">← Volver a ejercicios</Link><span aria-hidden="true">/</span><span>Práctica</span></nav>
      {loading ? <div className="workspace-panel catalog-message" role="status">Cargando ejercicio…</div>
        : error ? <div className="workspace-panel catalog-message"><h1>No se ha podido abrir el ejercicio</h1><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Volver a intentar</button></div>
          : exercise && <>
            <div className="catalog-heading practice-heading"><div><p className="hero-eyebrow">A tu ritmo, reto a reto</p><h1>{exercise.titulo}</h1><p>Lee el enunciado, escribe tu solución y ponla a prueba.</p></div><span className={`difficulty difficulty-${exercise.dificultad}`}>{difficulties[exercise.dificultad]}</span></div>
            <PracticeWorkspace key={`${exercise.id}:${user?.id || 'invitado'}`} exercise={exercise} user={user} />
          </>}
    </main>
  </SiteLayout>;
}
