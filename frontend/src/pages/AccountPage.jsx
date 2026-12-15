import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { auth } from '../api/auth.js';
import { profileRequest } from '../api/perfil.js';
import SiteLayout from '../components/SiteLayout.jsx';
import Field from '../components/Field.jsx';
import RankBadge from '../components/RankBadge.jsx';
import ProfileSecurity from '../components/ProfileSecurity.jsx';
import ProfileStats from '../components/ProfileStats.jsx';
import EditorSettings from '../components/EditorSettings.jsx';
import AvatarEditor from '../components/AvatarEditor.jsx';
import UserAvatar from '../components/UserAvatar.jsx';

const sections = [['perfil', 'Mi perfil', '01'], ['estadisticas', 'Estadísticas', '02'], ['seguridad', 'Seguridad', '03'], ['editor', 'Editor', '04']];

function ProfileForm({ profile, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError(''); setMessage('');
    try { const data = await profileRequest('', values); onChange(data.profile); setMessage('Perfil actualizado.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="profile-card" aria-labelledby="personal-title">
    <form className="profile-form" onSubmit={save} aria-busy={busy}>
      <div className="profile-personal-top">
        <div className="profile-personal-fields">
          <div className="profile-personal-heading"><h2 id="personal-title">Información personal</h2></div>
          <fieldset disabled={busy}>
            <div className="profile-form-grid">
              <Field id="profile-alias" name="alias" label="Alias" defaultValue={profile.alias} required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]{3,24}" hint="De 3 a 24 letras, números o guiones bajos." autoComplete="username" />
              <Field id="profile-name" name="nombre" label="Nombre (opcional)" defaultValue={profile.nombre} maxLength={80} autoComplete="name" />
            </div>
          </fieldset>
        </div>
        <AvatarEditor profile={profile} onChange={onChange} />
      </div>
      <fieldset disabled={busy}>
        <Field id="profile-email" label="Correo electrónico" value={profile.email} readOnly type="email" hint="No se puede cambiar." />
        <div className="field"><label htmlFor="profile-bio">Sobre ti (opcional)</label><textarea id="profile-bio" name="biografia" defaultValue={profile.biografia} maxLength={280} rows={3} aria-describedby="profile-bio-help" /><p className="field-hint" id="profile-bio-help">Hasta 280 caracteres.</p></div>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="profile-success" role="status">{message}</p>}
      <div className="profile-form-footer"><span>Tu nombre y biografía solo aparecen en tu cuenta.</span><button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy}>{busy ? 'Guardando…' : 'Guardar perfil'}</button></div>
    </form>
  </section>;
}

export default function AccountPage({ user, onUserChange, onLogout }) {
  const [search, setSearch] = useSearchParams();
  const section = sections.some(([id]) => id === search.get('seccion')) ? search.get('seccion') : 'perfil';
  const contentRef = useRef(null);
  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);
  useLayoutEffect(() => {
    contentRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [section]);
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    document.title = 'Mi perfil · LeetBattle';
    const controller = new AbortController();
    setError(''); setStatsError('');
    profileRequest('', undefined, controller.signal).then(({ profile: value }) => setProfile(value))
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    profileRequest('/estadisticas', undefined, controller.signal).then(setStats)
      .catch((err) => { if (!controller.signal.aborted) setStatsError(err.message); });
    return () => controller.abort();
  }, [attempt]);
  function updateProfile(value) {
    setProfile(value);
    onUserChange({ ...user, alias: value.alias, puntuacion: value.puntuacion, avatarUrl: value.avatarUrl });
  }
  async function logout() {
    setBusy(true); setError('');
    try { await auth.logout(); onLogout(); navigate('/iniciar-sesion'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const rank = stats?.ranks.filter((item) => item.puntos_minimos <= user.puntuacion).at(-1);
  const nextRank = stats?.ranks.find((item) => item.puntos_minimos > user.puntuacion);
  const evaluated = stats ? stats.totals.aceptados + stats.totals.errores : 0;
  const acceptance = evaluated ? Math.round(stats.totals.aceptados / evaluated * 100) : null;

  return <SiteLayout user={user} onLogout={onLogout}>
    <main ref={contentRef} id="contenido" className="account-page" tabIndex={-1}>
      <div className="catalog-heading"><div><h1>Mi perfil</h1></div><Link className="secondary-button" to="/ejercicios">Seguir practicando <span aria-hidden="true">↗</span></Link></div>
      <div className={`account-layout${section === 'editor' ? ' account-editor-layout' : ''}`}>
        <aside className="account-sidebar">
          <div className="account-identity"><UserAvatar user={user} className="account-avatar" size={64} /><strong>{user.alias}</strong><span>{user.email}</span></div>
          <nav aria-label="Secciones del perfil">{sections.map(([id, label, number]) => <Link key={id} to={id === 'perfil' ? '/cuenta' : `/cuenta?seccion=${id}`} aria-current={section === id ? 'page' : undefined}><span aria-hidden="true">{number}</span>{label}</Link>)}</nav>
          <button type="button" className="account-logout text-link" disabled={busy} onClick={logout}>{busy ? 'Cerrando sesión…' : 'Cerrar sesión'} <span aria-hidden="true">↗</span></button>
        </aside>
        <div className="account-main">
          {error && <div className="profile-card"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Volver a intentar</button></div>}
          {!profile && !error ? <div className="profile-card" role="status">Cargando tu perfil…</div> : profile && <>
            {section === 'perfil' && <>
              <section className="profile-card profile-overview" aria-labelledby="overview-title"><div><h2 id="overview-title">{user.alias}</h2>{profile.biografia && <p>{profile.biografia}</p>}<div className="profile-inline-meta">{rank && <RankBadge rank={rank.id} name={rank.nombre} />}<span>{user.puntuacion.toLocaleString('es-ES')} puntos</span><Link className="text-link" to="/clasificacion">Ver clasificación →</Link></div></div>{rank && <div className="profile-rank-progress"><span>{nextRank ? `Siguiente rango: ${nextRank.nombre}` : 'Rango Maestro alcanzado'}</span><progress aria-label="Progreso de rango" value={nextRank ? user.puntuacion - rank.puntos_minimos : 1} max={nextRank ? nextRank.puntos_minimos - rank.puntos_minimos : 1} /><small>{nextRank ? `${(nextRank.puntos_minimos - user.puntuacion).toLocaleString('es-ES')} puntos restantes` : 'Rango máximo'}</small></div>}</section>
              {statsError ? <p className="form-error" role="alert">{statsError}</p> : <div className="profile-metrics">{[['Ejercicios resueltos', stats?.totals.resueltos], ['Envíos realizados', stats?.totals.envios], ['Tasa de acierto', stats ? acceptance === null ? '—' : `${acceptance} %` : undefined]].map(([label, value]) => <div className="profile-card" key={label}><span>{label}</span><strong>{value ?? '…'}</strong></div>)}</div>}
              <ProfileForm profile={profile} onChange={updateProfile} />
              <div className="profile-card profile-security-hint"><div><h2>Seguridad</h2><p>Verificación en dos pasos: <strong>{profile.twoFactorEnabled ? 'Activada' : 'Desactivada'}</strong>.</p></div><button className="secondary-button" onClick={() => setSearch({ seccion: 'seguridad' })}>Gestionar seguridad</button></div>
            </>}
            {section === 'estadisticas' && <ProfileStats stats={stats} error={statsError} onRetry={() => setAttempt((value) => value + 1)} />}
            {section === 'seguridad' && <ProfileSecurity profile={profile} onChange={updateProfile} />}
            {section === 'editor' && <EditorSettings profile={profile} onChange={updateProfile} />}
          </>}
        </div>
      </div>
    </main>
  </SiteLayout>;
}
