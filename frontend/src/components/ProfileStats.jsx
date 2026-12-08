import { Link } from 'react-router-dom';
import { verdictLabels, verdictTone } from './SubmissionResult.jsx';

const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
export default function ProfileStats({ stats, error, onRetry }) {
  if (error) return <div className="profile-card"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={onRetry}>Actualizar estadísticas</button></div>;
  if (!stats) return <div className="profile-card" role="status">Cargando estadísticas…</div>;
  const { totals, verdicts, difficulties, recent } = stats;
  const evaluated = totals.aceptados + totals.errores;
  return <>
    <section className="profile-card"><p className="hero-eyebrow">Cada intento cuenta</p><h2>Tu actividad en números</h2><p>Incluye tus envíos de práctica y competición. Un ejercicio resuelto cuenta una sola vez.</p>
      <div className="profile-stats-grid">{[['Envíos', totals.envios], ['Soluciones aceptadas', totals.aceptados], ['Ejercicios resueltos', totals.resueltos], ['Envíos con errores', totals.errores]].map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <p className="profile-stat-note">Tasa de acierto: <strong>{evaluated ? `${Math.round(totals.aceptados / evaluated * 100)} %` : 'Sin envíos evaluados'}</strong>. Los {totals.pendientes} pendientes y {totals.errores_internos} errores del servicio quedan fuera de esta tasa.</p>
    </section>
    <div className="profile-two-columns">
      <section className="profile-card"><h2>Resultados de envíos</h2>{verdicts.length ? <ul className="profile-breakdown">{verdicts.map((item) => <li key={item.veredicto}><div><span className={`verdict-${verdictTone(item.veredicto)}`}>{verdictLabels[item.veredicto]}</span><strong>{item.total}</strong></div><progress aria-label={verdictLabels[item.veredicto]} value={item.total} max={totals.envios || 1} /></li>)}</ul> : <p>Aquí verás el resultado de cada intento cuando envíes tu primera solución.</p>}</section>
      <section className="profile-card"><h2>Resueltos por dificultad</h2><ul className="profile-breakdown">{[['facil', 'Fácil'], ['media', 'Media'], ['dificil', 'Difícil']].map(([key, label]) => <li key={key}><div><span>{label}</span><strong>{difficulties.find((item) => item.dificultad === key)?.total || 0}</strong></div></li>)}</ul><Link className="text-link" to="/ejercicios">Buscar mi próximo reto →</Link></section>
    </div>
    <section className="profile-card profile-activity"><div className="profile-section-heading"><div><h2>Últimos envíos</h2><p>Los diez intentos más recientes de tu cuenta.</p></div></div>
      {recent.length ? <div className="catalog-table-scroll" role="region" aria-label="Actividad reciente" tabIndex={0}><table className="catalog-table"><caption className="sr-only">Tus últimos diez envíos</caption><thead><tr><th scope="col">Ejercicio</th><th scope="col">Fecha</th><th scope="col">Resultado</th></tr></thead><tbody>{recent.map((item) => <tr key={item.id}><th scope="row"><Link className="text-link" to={`/ejercicios/${item.ejercicio_id}`}>{item.titulo}</Link><small>Envío #{item.id}</small></th><td><time dateTime={item.enviado_en}>{date.format(new Date(item.enviado_en))}</time></td><td className={`verdict-${verdictTone(item.veredicto)}`}>{verdictLabels[item.veredicto]}</td></tr>)}</tbody></table></div> : <div className="profile-empty"><p>Tu próxima solución empieza aquí.</p><Link className="secondary-button" to="/ejercicios">Explorar ejercicios</Link></div>}
    </section>
  </>;
}
