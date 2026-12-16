import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { duelRequest } from '../../api/duelos.js';
import useDuelClock from './useDuelClock.js';

export function useRematches(enabled, origin) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [revision, setRevision] = useState(0);
  const active = useRef(false);

  useEffect(() => {
    if (!enabled) { setItems([]); setError(''); setConnectionError(''); return; }
    active.current = true;
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const { revanchas } = await duelRequest(origin ? '/revanchas?origen=' + origin : '/revanchas', undefined, controller.signal);
        if (controller.signal.aborted) return;
        setConnectionError('');
        const started = revanchas.find(item => item.codigo);
        if (started) navigate('/duelos/' + started.codigo);
        else {
          setItems(revanchas);
          setReady(true);
        }
      } catch (err) {
        if (!controller.signal.aborted) setConnectionError(err.message);
      } finally { loading = false; }
    }
    refresh();
    const timer = setInterval(refresh, 3000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active.current = false;
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, revision, navigate, origin]);

  async function send(path) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { invitacion } = await duelRequest(path, {});
      if (active.current && invitacion.codigo) navigate('/duelos/' + invitacion.codigo);
    } catch (err) { if (active.current) setError(err.message); }
    finally { setBusy(false); setRevision(value => value + 1); }
  }
  return { items, ready, busy, error: connectionError || error, send };
}

function RematchNotice({ item, mine, controls }) {
  const now = useDuelClock(item, 1000);
  const seconds = Math.max(0, Math.ceil((Date.parse(item.expira_en) - now) / 1000));
  const respond = action => controls.send(`/invitaciones/${item.id}/${action}`);
  return <div className="rematch-notice" role="group" aria-label={`Revancha con ${item.alias}`}>
    <div><strong>{mine ? `Revancha enviada a ${item.alias}` : `${item.alias} te pide la revancha`}</strong>
      <span>Casual · {({ facil: 'Fácil', media: 'Media', dificil: 'Difícil' })[item.dificultad]} · Sin puntos</span>
      <span role="timer">{seconds ? `Caduca en ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Revancha caducada'}</span>
    </div>
    <div className="invite-actions">
      {mine ? <button className="secondary-button" disabled={controls.busy || !seconds} onClick={() => respond('cancelar')}>Cancelar revancha</button> : <>
        <button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={controls.busy || !seconds} onClick={() => respond('aceptar')}>Aceptar revancha</button>
        <button className="secondary-button" disabled={controls.busy || !seconds} onClick={() => respond('rechazar')}>Rechazar</button>
      </>}
    </div>
  </div>;
}

export function RematchButton({ code, controls }) {
  if (!controls.ready || controls.items.some(item => item.origen === code && item.estado !== 'cancelada')) return null;
  return <button className="secondary-button" disabled={controls.busy} onClick={() => controls.send(`/${code}/revancha`)}>Revancha</button>;
}

function closedMessage(item, userId) {
  const mine = item.emisor_id === String(userId);
  if (item.cierre_automatico) return `Revancha con ${item.alias} cancelada porque ha empezado otra partida.`;
  if (item.estado === 'rechazada') return mine
    ? `${item.alias} ha rechazado tu revancha.`
    : `Has rechazado la revancha de ${item.alias}.`;
  return mine ? `Has cancelado la revancha con ${item.alias}.` : `${item.alias} ha cancelado la revancha.`;
}

export function Rematches({ controls, userId }) {
  return <>
    {controls.error && <p className="form-error" role="alert">{controls.error}</p>}
    <div className="rematch-updates" role="status">
      {controls.items.filter(item => item.estado !== 'pendiente').map(item =>
        <p key={item.id}>{closedMessage(item, userId)}</p>)}
    </div>
    {controls.items.filter(item => item.estado === 'pendiente').map(item =>
      <RematchNotice key={item.id} item={item} mine={item.emisor_id === String(userId)} controls={controls}/>)}
  </>;
}
