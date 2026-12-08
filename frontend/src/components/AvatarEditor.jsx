import { useEffect, useRef, useState } from 'react';
import { profileRequest } from '../api/perfil.js';
import UserAvatar from './UserAvatar.jsx';

export default function AvatarEditor({ profile, onChange }) {
  const input = useRef(null);
  const reader = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => () => reader.current?.abort(), []);
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(''); setMessage('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
      setError('Elige una imagen JPG, PNG o WebP de hasta 2 MiB.'); return;
    }
    setBusy('reading');
    const fileReader = new FileReader();
    reader.current = fileReader;
    fileReader.onload = () => { setPreview(fileReader.result); setBusy(''); };
    fileReader.onerror = () => { setError('No se ha podido leer la imagen. Elige otro archivo.'); setBusy(''); };
    fileReader.readAsDataURL(file);
  }
  async function save(image) {
    if (busy) return;
    setBusy(image === null ? 'removing' : 'saving'); setError(''); setMessage('');
    try {
      const data = await profileRequest('/avatar', { image });
      onChange(data.profile); setPreview(null); setMessage(data.message);
    } catch (err) { setError(err.message); }
    finally { setBusy(''); }
  }
  return <div className="avatar-editor" role="group" aria-label="Foto de perfil" aria-busy={!!busy}>
    {preview ? <img className="account-avatar" src={preview} width="88" height="88" alt="Vista previa de tu nueva foto de perfil" />
      : <UserAvatar user={profile} className="account-avatar" size={88} />}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Seleccionar foto de perfil" hidden disabled={!!busy} onChange={choose} />
    <button className="text-link" type="button" disabled={!!busy} onClick={() => input.current.click()}>{busy === 'reading' ? 'Leyendo imagen…' : preview ? 'Elegir otra foto' : 'Cambiar foto'}</button>
    <p className="field-hint">JPG, PNG o WebP · Hasta 2 MiB.<br />Se recortará al centro.</p>
    {preview ? <div className="avatar-actions"><button className="secondary-button" type="button" disabled={!!busy} onClick={() => save(preview)}>{busy === 'saving' ? 'Guardando…' : 'Guardar foto'}</button><button className="text-link" type="button" disabled={!!busy} onClick={() => { setPreview(null); setError(''); }}>Cancelar</button></div>
      : profile.avatarUrl && <button className="text-link" type="button" disabled={!!busy} onClick={() => save(null)}>{busy === 'removing' ? 'Eliminando…' : 'Eliminar foto'}</button>}
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="profile-success" role="status">{message}</p>}
  </div>;
}
