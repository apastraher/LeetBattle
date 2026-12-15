import { useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { sessionExpiredEvent } from './api/http.js';
import { auth } from './api/auth.js';
import AuthLayout from './components/AuthLayout.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import AuthPage from './pages/AuthPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ExercisesPage from './pages/ExercisesPage.jsx';
import RankingPage from './pages/RankingPage.jsx';
import PracticePage from './pages/PracticePage.jsx';
import DuelsPage from './pages/DuelsPage.jsx';
import HelpPage from './pages/HelpPage.jsx';
import FriendsPage from './pages/FriendsPage.jsx';
import { authDestination } from './api/auth.js';

export default function App() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const destination = authDestination(search);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const explicitLogout=useRef(false);
  function loggedOut(){explicitLogout.current=true;setUser(null);setSessionError('');}
  function authenticated(value){explicitLogout.current=false;setSessionError('');setUser(value);}

  useEffect(() => {
    function expireSession() {
      if (!user) return;
      explicitLogout.current=false;
      setUser(null);
      setSessionError('La sesión ha caducado. Inicia sesión de nuevo.');
      const returnQuery = /^(?:\/amigos|\/ejercicios\/[1-9]\d{0,18}|\/duelos(?:\/[A-F0-9]{12})?)$/.test(pathname)
        ? `?volver=${encodeURIComponent(pathname)}` : '';
      navigate(`/iniciar-sesion${returnQuery}`, { replace: true });
    }
    window.addEventListener(sessionExpiredEvent, expireSession);
    return () => window.removeEventListener(sessionExpiredEvent, expireSession);
  }, [user, pathname, navigate]);

  useEffect(() => {
    let active = true;
    auth.me().then(({ user }) => { if (active) setUser(user); })
      .catch((error) => { if (active && error.status !== 401) setSessionError(error.message); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  function authScreen(content) {
    return <><ThemeToggle /><AuthLayout>{sessionError && <p className="form-error" role="alert">{sessionError}</p>}{content}</AuthLayout></>;
  }

  if (checking) return authScreen(<p className="session-loading" role="status">Comprobando sesión…</p>);

  return (
    <Routes>
      <Route path="/" element={<><HomePage user={user} onLogout={() => { setUser(null); setSessionError(''); }} />{sessionError && <p className="home-session-error form-error" role="alert">{sessionError}</p>}</>} />
      <Route path="/ejercicios" element={<><ExercisesPage user={user} onLogout={() => { setUser(null); setSessionError(''); }} />{sessionError && <p className="home-session-error form-error" role="alert">{sessionError}</p>}</>} />
      <Route path="/ejercicios/:id" element={<><PracticePage user={user} onLogout={() => { setUser(null); setSessionError(''); }} />{sessionError && <p className="home-session-error form-error" role="alert">{sessionError}</p>}</>} />
      <Route path="/clasificacion" element={<><RankingPage user={user} onLogout={() => { setUser(null); setSessionError(''); }} />{sessionError && <p className="home-session-error form-error" role="alert">{sessionError}</p>}</>} />
      <Route path="/ayuda" element={<HelpPage user={user} onLogout={loggedOut} />} />
      <Route path="/amigos" element={user ? <FriendsPage user={user} onLogout={loggedOut} /> : <Navigate to={explicitLogout.current ? '/iniciar-sesion' : '/iniciar-sesion?volver=%2Famigos'} replace />} />
      {['/duelos','/duelos/:code'].map(path=><Route key={path} path={path} element={user?<DuelsPage user={user} onLogout={loggedOut} onUserChange={setUser}/>:<Navigate to={explicitLogout.current?'/iniciar-sesion':`/iniciar-sesion?volver=${encodeURIComponent(pathname)}`} replace/>}/>)}
      <Route path="/iniciar-sesion" element={user ? <Navigate to={destination} replace /> : authScreen(<AuthPage key="login" onAuthenticated={authenticated} />)} />
      <Route path="/registro" element={user ? <Navigate to={destination} replace /> : authScreen(<AuthPage key="register" register onAuthenticated={authenticated} />)} />
      <Route path="/cuenta" element={user ? <AccountPage user={user} onUserChange={setUser} onLogout={() => setUser(null)} /> : <Navigate to="/iniciar-sesion" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
