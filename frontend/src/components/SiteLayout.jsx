import { useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import ProfileMenu from './ProfileMenu.jsx';

const upcoming = {
  clasificacion: { title: 'Clasificación', description: 'Aquí podrás comparar tu puntuación con la de otros programadores cuando estén disponibles los duelos.' },
  duelos: { title: 'Duelos 1v1', description: 'Pronto podrás desafiar a otros programadores y resolver retos en tiempo real. Por ahora, descubre el reto diario.' },
};

export default function SiteLayout({ user, onLogout, children }) {
  const dialogRef = useRef(null);
  const [feature, setFeature] = useState('duelos');

  function showUpcoming(name) {
    setFeature(name);
    dialogRef.current.showModal();
  }

  return (
    <div id="arriba" className="home-shell min-h-dvh bg-lb-fondo text-lb-texto">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="home-header">
        <Link to="/" className="brand home-brand" aria-label="LeetBattle, inicio">
          <span className="brand-mark"><img src="/logo-leetbattle.png" alt="" width="1304" height="1212" /></span>
          <span>LeetBattle</span>
        </Link>
        <nav className="home-nav" aria-label="Navegación principal">
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/ejercicios">Ejercicios</NavLink>
          <button onClick={() => showUpcoming('clasificacion')}>Clasificación</button>
        </nav>
        <div className="home-header-actions">
          <ThemeToggle />
          <ProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>
      {typeof children === 'function' ? children(showUpcoming) : children}
      <footer className="home-footer">
        <span>LeetBattle</span>
        <p>Programación, práctica y duelos 1v1.</p>
        <a href="#arriba">Volver arriba <span aria-hidden="true">↑</span></a>
      </footer>
      <dialog ref={dialogRef} className="recovery-dialog feature-dialog" aria-labelledby="feature-title"
        onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
        <p className="eyebrow">Próximamente</p>
        <h2 id="feature-title">{upcoming[feature].title}</h2>
        <p>{upcoming[feature].description}</p>
        <form method="dialog"><button className="secondary-button" autoFocus>Volver al inicio</button></form>
      </dialog>
    </div>
  );
}
