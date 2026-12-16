import { Link } from 'react-router-dom';
import { difficulties as difficultyLabels } from './ExerciseDialog.jsx';
import { verdictLabels, verdictTone } from './SubmissionResult.jsx';

const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
export default function ProfileStats({ stats, error, onRetry }) {
  if (error) return <div className="profile-card"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={onRetry}>Actualizar estadísticas</button></div>;
  if (!stats) return <div className="profile-card" role="status">Cargando estadísticas…</div>;
  const { totals, verdicts, difficulties, recent } = stats;
  const evaluated = totals.aceptados + totals.errores;
  return <>
    <section className="profile-card"><h2>Estadísticas</h2>
      <div className="profile-stats-grid">{[['Envíos', totals.envios], ['Soluciones aceptadas', totals.aceptados], ['Ejercicios resueltos', totals.resueltos], ['Envíos con errores', totals.errores]].map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <p className="profile-stat-note">Tasa de acierto: <strong>{evaluated ? `${Math.round(totals.aceptados / evaluated * 100)} %` : 'Sin envíos evaluados'}</strong></p>
      <details className="profile-stat-note"><summary>Cómo se calculan</summary><p>Incluye práctica y competición. Cada ejercicio resuelto cuenta una vez. La tasa de acierto excluye {totals.pendientes} envíos pendientes y {totals.errores_internos} errores del servicio.</p></details>
    </section>
    <div className="profile-two-columns">
      <section className="profile-card"><h2>Resultados de envíos</h2>{verdicts.length ? <ul className="profile-breakdown">{verdicts.map((item) => <li key={item.veredicto}><div><span className={`verdict-${verdictTone(item.veredicto)}`}>{verdictLabels[item.veredicto]}</span><strong>{item.total}</strong></div><progress aria-label={verdictLabels[item.veredicto]} value={item.total} max={totals.envios || 1} /></li>)}</ul> : <p>Sin envíos.</p>}</section>
      <section className="profile-card">
        <h2>Resueltos por dificultad</h2>
        <ul className="profile-breakdown profile-exercise-progress">
          {Object.entries(difficultyLabels).map(([key, label]) => {
            const { total = 0, disponibles = 0 } = difficulties.find(item => item.dificultad === key) ?? {};
            return <li key={key}>
              <div><span>{label}</span><strong>{total} de {disponibles}</strong></div>
              {disponibles > 0 && <progress aria-label={`Ejercicios resueltos · ${label}`} value={total} max={disponibles} />}
              {total < disponibles && <Link className="text-link" aria-label={`Ver ejercicios por resolver · ${label}`}
                to={`/ejercicios?dificultad=${key}&progreso=por_resolver`}>Ver ejercicios por resolver →</Link>}
            </li>;
          })}
        </ul>
        <Link className="text-link" to="/ejercicios">Ver ejercicios →</Link>
      </section>
    </div>
    <section className="profile-card profile-activity"><div className="profile-section-heading"><div><h2>Últimos envíos</h2></div></div>
      {recent.length ? <div className="catalog-table-scroll" role="region" aria-label="Actividad reciente" tabIndex={0}><table className="catalog-table"><caption className="sr-only">Tus últimos diez envíos</caption><thead><tr><th scope="col">Ejercicio</th><th scope="col">Fecha</th><th scope="col">Resultado</th></tr></thead><tbody>{recent.map((item) => <tr key={item.id}><th scope="row"><Link className="text-link" to={`/ejercicios/${item.ejercicio_id}`}>{item.titulo}</Link><small>Envío #{item.id}</small></th><td><time dateTime={item.enviado_en}>{date.format(new Date(item.enviado_en))}</time></td><td className={`verdict-${verdictTone(item.veredicto)}`}>{verdictLabels[item.veredicto]}</td></tr>)}</tbody></table></div> : <div className="profile-empty"><p>Sin envíos.</p><Link className="secondary-button" to="/ejercicios">Explorar ejercicios</Link></div>}
    </section>
  </>;
}
