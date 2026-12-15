import { Link } from 'react-router-dom';

function ModeIcon({ type }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'practica' && <><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" /></>}
    {type === 'duelos' && <><path d="m5 3 16 16-2 2L3 5V3h2Zm14 0L3 19l2 2L21 5V3h-2ZM2 16l6 6m8 0 6-6" /></>}
    {type === 'clasificacion' && <><path d="M4 21V11h5v10m1 0V4h5v17m1 0v-7h5v7M2 21h21" /></>}
  </svg>;
}

export default function HomeModes() {
  return (
    <section className="home-modes" aria-labelledby="modes-title">
      <div className="modes-heading">
        <div><h2 id="modes-title">Modos de juego</h2></div>
      </div>
      <div className="mode-grid">
        <article className="mode-card">
          <div className="mode-card-top"><span className="mode-icon"><ModeIcon type="practica" /></span><span className="mode-label">Práctica</span></div>
          <h3>Reto diario</h3>
          <p>Un ejercicio nuevo cada día.</p>
          <a className="mode-action" href="#reto-diario">Ir al reto diario <span aria-hidden="true">→</span></a>
        </article>
        <article className="mode-card">
          <div className="mode-card-top"><span className="mode-icon"><ModeIcon type="duelos" /></span><span className="mode-label">Casual y clasificatoria</span></div>
          <h3>Duelos 1v1</h3>
          <p>Resuelve el ejercicio antes que tu rival.</p>
          <Link className="mode-action" to="/duelos">Entrar a los duelos <span aria-hidden="true">→</span></Link>
        </article>
        <article className="mode-card">
          <div className="mode-card-top"><span className="mode-icon"><ModeIcon type="clasificacion" /></span></div>
          <h3>Clasificación</h3>
          <p>Puntos y rangos de los jugadores.</p>
          <Link className="mode-action" to="/clasificacion">Ver la clasificación <span aria-hidden="true">→</span></Link>
        </article>
      </div>
    </section>
  );
}
