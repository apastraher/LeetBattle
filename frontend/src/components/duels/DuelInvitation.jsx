import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { duelRequest } from '../../api/duelos.js';

const labels = { cancelada: 'Reto cancelado', rechazada: 'Reto rechazado', caducada: 'Reto caducado', aceptada: 'Reto aceptado' };
const levels = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

export default function DuelInvitation({ initial, userId }) {
  const [invite, setInvite] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const offset = useRef(Date.parse(initial.servidor_ahora) - now);
  const navigate = useNavigate();
  const pending = invite.estado === 'pendiente';
  const mine = invite.emisor_id === String(userId);
  const path = '/invitaciones/' + invite.id;
  const seconds = Math.max(0, Math.ceil((Date.parse(invite.expira_en) - now - offset.current) / 1000));

  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    let refreshing = false;
    async function refresh() {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const { invitacion } = await duelRequest(path, undefined, controller.signal);
        if (!controller.signal.aborted) {
          offset.current = Date.parse(invitacion.servidor_ahora) - Date.now();
          if (invitacion.estado !== 'pendiente') setInvite(invitacion);
        }
      } catch (err) {
        if (err.status === 404) setInvite(value => ({ ...value, estado: 'cancelada' }));
      } finally { refreshing = false; }
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(refresh, 2000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [path, pending]);

  useEffect(() => {
    if (initial.estado === 'pendiente' && invite.estado_duelo === 'en_curso') navigate('/duelos/' + invite.codigo);
  }, [initial.estado, invite, navigate]);

  async function respond(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { invitacion } = await duelRequest(`${path}/${action}`, {});
      setInvite(invitacion);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="duel-invite">
    <strong>{mine ? 'Reto enviado' : 'Invitación a duelo'}</strong>
    <span>Casual · {levels[invite.dificultad]} · Sin puntos</span>
    {pending && seconds > 0 ? <>
      <span role="timer">Caduca en {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      <div className="invite-actions">
        {mine ? <button className="secondary-button" disabled={busy} onClick={() => respond('cancelar')}>Cancelar reto</button> : <>
          <button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy} onClick={() => respond('aceptar')}>Aceptar duelo</button>
          <button className="secondary-button" disabled={busy} onClick={() => respond('rechazar')}>Rechazar</button>
        </>}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </> : <span role="status">{labels[invite.estado] || labels.caducada}</span>}
    {invite.codigo && <Link className="text-link" to={'/duelos/' + invite.codigo}>Ver duelo</Link>}
  </div>;
}
