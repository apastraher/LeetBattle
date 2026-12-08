import { useState } from 'react';
import Field from './Field.jsx';
import { profileRequest } from '../api/perfil.js';

function CodeField({ id = 'security-code' }) {
  return <Field id={id} name="code" label="Código de verificación o recuperación" autoComplete="one-time-code" required maxLength={32} hint="Usa un código nuevo de tu aplicación o un código de recuperación sin usar." />;
}
function CurrentPassword({ id }) {
  return <Field id={id} name="currentPassword" label="Contraseña actual" type="password" autoComplete="current-password" required maxLength={128} />;
}
export default function ProfileSecurity({ profile, onChange }) {
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  async function submit(event, path, success) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true); setError(null); setResult(null);
    try {
      const data = await profileRequest(path, values);
      if (data.profile) onChange(data.profile);
      if (path === '/2fa/setup') setSetup({ secret: data.secret, qrCode: data.qrCode });
      if (path === '/2fa/enable') { setSetup(null); setCodes(data.recoveryCodes); }
      if (path === '/2fa/disable') setCodes(null);
      form.reset();
      setResult({ path, message: data.message || success });
    } catch (err) { setError({ path, message: err.message }); }
    finally { setBusy(false); }
  }
  const feedback = (paths) => <>{error && paths.includes(error.path) && <p className="form-error" role="alert">{error.message}</p>}{result && paths.includes(result.path) && <p className="profile-success" role="status">{result.message}</p>}</>;
  async function cancelSetup() {
    setBusy(true); setError(null);
    try { await profileRequest('/2fa/cancel', {}); setSetup(null); setResult(null); }
    catch (err) { setError({ path: '/2fa/enable', message: err.message }); }
    finally { setBusy(false); }
  }
  return <>
    <section className="profile-card" aria-labelledby="two-factor-title"><div className="profile-section-heading"><div><p className="hero-eyebrow">Una capa más de protección</p><h2 id="two-factor-title">Autenticación en dos pasos</h2></div><span className={`profile-security-status ${profile.twoFactorEnabled ? 'is-enabled' : ''}`}>{profile.twoFactorEnabled ? 'Activada' : 'Desactivada'}</span></div>
      <p>Además de tu contraseña, al entrar se te pedirá un código de una aplicación de autenticación compatible con TOTP.</p>
      {codes && <div className="profile-recovery-codes" role="region" aria-label="Códigos de recuperación"><h3>Guarda tus códigos de recuperación</h3><p>Se muestran una sola vez. Cada código permite entrar una vez si pierdes el autenticador. Guárdalos fuera de LeetBattle antes de salir de esta sección.</p><ul>{codes.map((code) => <li key={code}><code>{code}</code></li>)}</ul><button className="secondary-button" onClick={() => {
        const url = URL.createObjectURL(new Blob([`LeetBattle · Códigos de recuperación\n${codes.join('\n')}\nCada código solo puede usarse una vez.\n`], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a'); link.href = url; link.download = 'leetbattle-recuperacion.txt'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Descargar códigos</button><button className="text-link" onClick={() => setCodes(null)}>Ya los he guardado</button></div>}
      {profile.twoFactorEnabled ? <>
        <p>Te quedan <strong>{profile.recoveryCodesRemaining}</strong> códigos de recuperación. Si los agotas o los pierdes, puedes desactivar y volver a activar la verificación con tu autenticador para crear otros nuevos.</p>
        <details className="profile-security-details"><summary>Desactivar la verificación en dos pasos</summary><form className="profile-form" onSubmit={(event) => submit(event, '/2fa/disable', 'Verificación en dos pasos desactivada. Se han cerrado las otras sesiones.')}><fieldset disabled={busy}><CurrentPassword id="disable-password" /><CodeField id="disable-code" /></fieldset>{feedback(['/2fa/disable'])}<button className="secondary-button" disabled={busy}>Desactivar dos pasos</button></form></details>
      </> : setup ? <form className="profile-form" onSubmit={(event) => submit(event, '/2fa/enable', 'Verificación en dos pasos activada. Se han cerrado las otras sesiones.')}>
        <div className="two-factor-setup">
          <figure className="two-factor-qr"><img src={setup.qrCode} width="320" height="320" alt="Código QR para añadir LeetBattle a tu aplicación de autenticación" /><figcaption>Escanéalo desde tu aplicación de autenticación.</figcaption></figure>
          <div className="two-factor-instructions"><h3>Vincula tu autenticador</h3><ol className="profile-setup-steps"><li>Abre la aplicación de autenticación de tu móvil y elige <strong>Añadir cuenta → Escanear código QR</strong>.</li><li>Escanea este QR para añadir <strong>LeetBattle ({profile.email})</strong>.</li><li>Introduce debajo el código de seis dígitos que muestra la aplicación para confirmar la activación.</li></ol><p className="field-hint">La configuración caduca en 10 minutos. No compartas el QR ni la clave de configuración.</p></div>
        </div>
        <details className="profile-security-details two-factor-manual"><summary>¿No puedes escanear el QR? Introducir la clave manualmente</summary><p>En tu autenticador, elige introducir una clave de configuración. Cuenta: <strong>LeetBattle ({profile.email})</strong>. Tipo: <strong>basado en el tiempo</strong>.</p><code className="profile-secret">{setup.secret}</code></details>
        <fieldset disabled={busy}><Field id="setup-code" name="code" label="Código de 6 dígitos" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" minLength={6} maxLength={6} /></fieldset>{feedback(['/2fa/enable'])}<div className="profile-inline-actions"><button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy}>Confirmar activación</button><button type="button" className="text-link" disabled={busy} onClick={cancelSetup}>Cancelar</button></div>
      </form> : <form className="profile-form" onSubmit={(event) => submit(event, '/2fa/setup', 'Escanea el QR con tu autenticador.')}><fieldset disabled={busy}><CurrentPassword id="setup-password" /></fieldset>{feedback(['/2fa/setup', '/2fa/disable'])}<button className="secondary-button" disabled={busy}>Configurar dos pasos</button></form>}
      {profile.twoFactorEnabled && feedback(['/2fa/enable'])}
    </section>
    <section className="profile-card" aria-labelledby="password-title"><h2 id="password-title">Cambiar contraseña</h2><p>Usa una contraseña única de entre 8 y 128 caracteres. Las otras sesiones se cerrarán al cambiarla.</p>
      <form className="profile-form" onSubmit={(event) => submit(event, '/password')}><fieldset disabled={busy}><CurrentPassword id="change-current-password" /><div className="profile-form-grid"><Field id="new-password" name="password" label="Nueva contraseña" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /><Field id="repeat-password" name="confirmPassword" label="Repite la nueva contraseña" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></div>{profile.twoFactorEnabled && <CodeField id="password-code" />}</fieldset>{feedback(['/password'])}<button className="secondary-button" disabled={busy}>{busy ? 'Comprobando…' : 'Actualizar contraseña'}</button></form>
    </section>
    <section className="profile-card" aria-labelledby="sessions-title"><h2 id="sessions-title">Control de sesiones</h2><p>Cierra el acceso en otros navegadores o dispositivos. Esta sesión permanecerá abierta.</p><form className="profile-form" onSubmit={(event) => submit(event, '/sesiones/cerrar-otras')}><fieldset disabled={busy}><CurrentPassword id="sessions-password" />{profile.twoFactorEnabled && <CodeField id="sessions-code" />}</fieldset>{feedback(['/sesiones/cerrar-otras'])}<button className="secondary-button" disabled={busy}>Cerrar otras sesiones</button></form></section>
  </>;
}
