import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import ProfileMenu from './ProfileMenu.jsx';
import FriendsNotice from './FriendsNotice.jsx';

export default function SiteLayout({ user, onLogout, beforeLogout, children }) {
  const [menuOpen,setMenuOpen]=useState(false);
  const menuId=useId(),menuButton=useRef(null),header=useRef(null);
  const location=useLocation();
  useEffect(()=>setMenuOpen(false),[location.pathname,location.search]);
  useEffect(()=>{
    if(!menuOpen)return;
    function outside(event){if(!header.current?.contains(event.target))setMenuOpen(false);}
    function escape(event){if(event.key==='Escape'){setMenuOpen(false);menuButton.current?.focus();}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[menuOpen]);

  return (
    <div id="arriba" className="home-shell min-h-dvh bg-lb-fondo text-lb-texto">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header ref={header} className="home-header" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setMenuOpen(false);}}>
        <Link to="/" className="brand home-brand" aria-label="LeetBattle, inicio">
          <span className="brand-mark"><img src="/logo-leetbattle.png" alt="" width="1304" height="1212" /></span>
          <span>LeetBattle</span>
        </Link>
        <nav id={menuId} className="home-nav" data-open={menuOpen||undefined} aria-label="Navegación principal" onClick={()=>setMenuOpen(false)}>
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/ejercicios">Ejercicios</NavLink>
          <NavLink to="/duelos">Duelos</NavLink>
          <NavLink to="/clasificacion">Clasificación</NavLink>
          {user && <NavLink to="/amigos">Amigos <FriendsNotice /></NavLink>}
          <NavLink to="/ayuda">Ayuda</NavLink>
        </nav>
        <div className="home-header-actions">
          <ThemeToggle />
          <ProfileMenu user={user} onLogout={onLogout} beforeLogout={beforeLogout}/>
          <button ref={menuButton} className="mobile-menu-toggle" aria-label={menuOpen?'Cerrar menú de navegación':'Abrir menú de navegación'} aria-expanded={menuOpen} aria-controls={menuId} onClick={()=>setMenuOpen(open=>!open)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">{menuOpen?<path d="m6 6 12 12M6 18 18 6"/>:<path d="M4 6h16M4 12h16M4 18h16"/>}</svg></button>
        </div>
      </header>
      {children}
      <footer className="home-footer">
        <span>LeetBattle</span>
        <p>Programación, práctica y duelos 1v1.</p>
        <Link to="/ayuda">Ayuda y preguntas frecuentes</Link>
        <a href="#arriba">Volver arriba <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  );
}
