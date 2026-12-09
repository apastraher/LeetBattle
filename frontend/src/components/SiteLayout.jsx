import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import ProfileMenu from './ProfileMenu.jsx';

export default function SiteLayout({ user, onLogout, children }) {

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
          <NavLink to="/duelos">Duelos</NavLink>
          <NavLink to="/clasificacion">Clasificación</NavLink>
        </nav>
        <div className="home-header-actions">
          <ThemeToggle />
          <ProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>
      {children}
      <footer className="home-footer">
        <span>LeetBattle</span>
        <p>Programación, práctica y duelos 1v1.</p>
        <a href="#arriba">Volver arriba <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  );
}
