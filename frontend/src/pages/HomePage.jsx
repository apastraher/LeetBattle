import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import DailyChallenge from '../components/DailyChallenge.jsx';
import HomeModes from '../components/HomeModes.jsx';
import SiteLayout from '../components/SiteLayout.jsx';

export default function HomePage({ user, onLogout }) {
  useEffect(() => { document.title = 'Inicio · LeetBattle'; }, []);

  return (
    <SiteLayout user={user} onLogout={onLogout}>
      {(showUpcoming) => <main id="contenido" className="home-content" tabIndex={-1}>
        <div className="home-hero">
          <section className="home-intro" aria-labelledby="home-title">
            <p className="hero-eyebrow">{user ? `Hola, ${user.alias}. ¿Un nuevo desafío?` : 'Tu siguiente desafío empieza aquí'}</p>
            <h1 id="home-title"><span>Piensa.</span><span>Programa.</span><span className="hero-accent">Compite.</span></h1>
            <p className="hero-description">Desafía a otros programadores<br className="hero-line-break" /> resolviendo retos en tiempo real.</p>
            {user
              ? <button className="primary-button bg-lb-accion text-lb-sobre-accion" onClick={() => showUpcoming('duelos')}>Entrar a competir <span aria-hidden="true">→</span></button>
              : <Link className="primary-button bg-lb-accion text-lb-sobre-accion" to="/iniciar-sesion">Entrar a competir <span aria-hidden="true">→</span></Link>}
            <p className="hero-caption">Practica a tu ritmo. Compite cuando estés listo.</p>
          </section>
          <DailyChallenge />
        </div>
        <HomeModes onFeature={showUpcoming} />
      </main>}
    </SiteLayout>
  );
}
