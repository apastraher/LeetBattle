import StatusIcon from './StatusIcon.jsx';
import { Link } from 'react-router-dom';
export const verdictLabels = {
  pendiente: 'En cola de evaluación', aceptado: 'Solución aceptada', respuesta_incorrecta: 'Solución incorrecta',
  error_compilacion: 'Error de compilación', error_ejecucion: 'Error de ejecución',
  tiempo_excedido: 'Tiempo excedido', memoria_excedida: 'Memoria excedida', error_interno: 'Evaluación no disponible',
};
export const verdictTone = (verdict) => verdict === 'aceptado' ? 'success' : verdict === 'pendiente' || verdict === 'error_interno' ? 'waiting' : 'error';

export default function SubmissionResult({ submission }) {
  return <section className="submission-result" aria-labelledby="result-title">
    <div className="workspace-panel-heading"><h2 id="result-title">Resultado</h2>{submission && <span>Envío #{submission.id}</span>}</div>
    <div className="submission-result-body" role="status" aria-live="polite" aria-atomic="true">
      {submission ? <>
        <p className={`submission-verdict verdict-${verdictTone(submission.veredicto)}`}>
          <span><StatusIcon type={submission.veredicto==='aceptado'?'success':submission.veredicto==='pendiente'?'pending':'error'}/></span>
          {verdictLabels[submission.veredicto] || 'Resultado no disponible'}
        </p>
        <p>{submission.mensaje || 'Envío guardado. Pendiente de evaluación.'}</p>
        {submission.diagnostico && <details open><summary>Mensajes del compilador</summary><pre tabIndex={0}><code>{submission.diagnostico}</code></pre></details>}
      </> : <p className="result-placeholder">Sin envíos.</p>}
    </div>
    <Link className="text-link result-help" to="/ayuda#resultados">Entender los resultados</Link>
  </section>;
}
