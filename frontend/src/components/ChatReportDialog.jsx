import { useEffect, useId, useRef, useState } from 'react';
import { friendsRequest } from '../api/amistades.js';

export default function ChatReportDialog({ friendshipId, onClose, onReported }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null), active = useRef(true);
  const titleId = useId(), descriptionId = useId(), reasonId = useId(), detailsId = useId();
  useEffect(() => {
    active.current = true;
    const previous = document.activeElement, node = dialog.current;
    node.showModal();
    return () => { active.current = false; node.close(); previous?.focus(); };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      await friendsRequest(`/${friendshipId}/reportar`, { method: 'POST', body: { motivo: reason, detalles: details } });
      if (active.current) onReported();
    } catch (err) {
      if (active.current) {
        if (err.status === 409) onReported();
        else setError(err.message);
      }
    } finally { if (active.current) setBusy(false); }
  }

  return <dialog ref={dialog} className="recovery-dialog chat-report-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <h2 id={titleId}>Reportar chat</h2>
    <p id={descriptionId}>Se adjuntan los últimos 50 mensajes de la conversación.</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="field"><label htmlFor={reasonId}>Motivo</label><select id={reasonId} autoFocus required value={reason} onChange={event => setReason(event.target.value)}>
          <option value="" disabled>Selecciona un motivo</option><option value="acoso">Acoso o insultos</option><option value="spam">Spam</option><option value="contenido_inapropiado">Contenido inapropiado</option><option value="otro">Otro</option>
        </select></div>
        <div className="field"><label htmlFor={detailsId}>Detalles (opcional)</label><textarea id={detailsId} rows={3} maxLength={1000} value={details} onChange={event => setDetails(event.target.value)}/></div>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="friend-confirm-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancelar</button><button className="primary-button" disabled={busy || !reason}>{busy ? 'Enviando…' : 'Enviar reporte'}</button></div>
    </form>
  </dialog>;
}
