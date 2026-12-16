import { useEffect, useRef, useState } from 'react';
import { duelRequest } from '../../api/duelos.js';

export default function DuelInviteDialog({ friend, onClose, onSent }) {
  const dialog = useRef(null);
  const [difficulty, setDifficulty] = useState('facil');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { mensaje } = await duelRequest('/invitaciones', { amistadId: friend.amistad_id, dificultad: difficulty });
      onSent(mensaje);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="recovery-dialog chat-report-dialog" aria-labelledby="invite-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <h2 id="invite-title">Retar a {friend.alias}</h2>
    <p>Duelo casual sin puntos. El reto caduca en 2 minutos. Mantén el chat abierto para entrar al aceptar tu rival.</p>
    <form onSubmit={send}>
      <fieldset disabled={busy}>
        <div className="field"><label htmlFor="invite-difficulty">Dificultad</label>
          <select autoFocus id="invite-difficulty" value={difficulty} onChange={event => setDifficulty(event.target.value)}>
            <option value="facil">Fácil</option><option value="media">Media</option><option value="dificil">Difícil</option>
          </select>
        </div>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="friend-confirm-actions">
        <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancelar</button>
        <button className="primary-button" disabled={busy}>{busy ? 'Enviando…' : 'Enviar reto'}</button>
      </div>
    </form>
  </dialog>;
}
