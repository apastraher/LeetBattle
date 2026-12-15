import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import DailyChallenge from '../components/DailyChallenge.jsx';
import HomeModes from '../components/HomeModes.jsx';
import SiteLayout from '../components/SiteLayout.jsx';

export default function HomePage({ user, onLogout }) {
  useEffect(() => { document.title = 'Inicio · LeetBattle'; }, []);

  return (
    <SiteLayout user={user} onLogout={onLogout}>
      <main id="contenido" className="home-content" tabIndex={-1}>
        <div className="home-hero">
          <section className="home-intro" aria-labelledby="home-title">
            {user && <p className="hero-eyebrow">Hola, {user.alias}</p>}
            <h1 id="home-title"><span>Piensa.</span><span>Programa.</span><span className="hero-accent">Compite.</span></h1>
            <p className="hero-description">Retos de programación y duelos 1v1.</p>
            {user
              ? <Link className="primary-button bg-lb-accion text-lb-sobre-accion" to="/duelos">Entrar a competir <span aria-hidden="true">→</span></Link>
              : <Link className="primary-button bg-lb-accion text-lb-sobre-accion" to="/iniciar-sesion?volver=%2Fduelos">Entrar a competir <span aria-hidden="true">→</span></Link>}
          </section>
          <DailyChallenge />
        </div>
        <HomeModes />
      </main>
    </SiteLayout>
  );
}
