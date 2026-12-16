import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { friendsChanged, friendsRequest } from '../api/amistades.js';
import UserAvatar from './UserAvatar.jsx';
import ChatActions from './ChatActions.jsx';
import DuelInviteDialog from './duels/DuelInviteDialog.jsx';
import DuelInvitation from './duels/DuelInvitation.jsx';
import ChatReportDialog from './ChatReportDialog.jsx';

const dateTime = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const merge = (previous, incoming) => [...new Map([...previous, ...incoming].map(message => [message.id, message])).values()]
  .sort((a, b) => BigInt(a.id) < BigInt(b.id) ? -1 : 1);

export default function FriendChat({ friend, user, draft, draftKey, onDraftChange, onSent, onClose, onRemove, onUnavailable }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const [older, setOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reported, setReported] = useState(false);
  const scroll = useRef(null), input = useRef(null), title = useRef(null), cursor = useRef(null), read = useRef(null);
  const nearBottom = useRef(true), prependHeight = useRef(null), active = useRef(true);

  useEffect(() => {
    active.current = true;
    title.current?.focus({ preventScroll: true });
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        let more = true, pages = 0;
        while (more && pages++ < 10 && !controller.signal.aborted) {
          const initial = !cursor.current;
          const data = await friendsRequest(`/${friend.amistad_id}/mensajes${initial ? '' : `?despues=${cursor.current}`}`, { signal: controller.signal });
          if (controller.signal.aborted) return;
          if (initial) setOlder(data.hayMas);
          if (data.mensajes.length) {
            cursor.current = data.mensajes.at(-1).id;
            setMessages(previous => merge(previous, data.mensajes));
          }
          more = !initial && data.hayMas;
        }
        if (cursor.current && read.current !== cursor.current && !document.hidden) {
          const until = cursor.current;
          await friendsRequest(`/${friend.amistad_id}/leidos`, { method: 'POST', body: { hasta: until }, signal: controller.signal });
          read.current = until;
          friendsChanged();
        }
        if (!controller.signal.aborted) setError('');
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err.message);
        if (err.status === 403 || err.status === 404) onUnavailable();
      } finally {
        if (!controller.signal.aborted) setLoading(false);
        busy = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 3000);
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [friend.amistad_id, attempt, onUnavailable]);

  useLayoutEffect(() => {
    const node = scroll.current;
    if (!node) return;
    if (prependHeight.current !== null) {
      node.scrollTop += node.scrollHeight - prependHeight.current;
      prependHeight.current = null;
    } else if (nearBottom.current) node.scrollTop = node.scrollHeight;
  }, [messages]);

  async function loadOlder() {
    if (loadingOlder || !messages.length) return;
    setLoadingOlder(true);
    try {
      const data = await friendsRequest(`/${friend.amistad_id}/mensajes?antes=${messages[0].id}`);
      if (!active.current) return;
      prependHeight.current = scroll.current?.scrollHeight ?? null;
      setMessages(previous => merge(previous, data.mensajes));
      setOlder(data.hayMas);
      setError('');
    } catch (err) { if (active.current) setError(err.message); }
    finally { if (active.current) setLoadingOlder(false); }
  }

  async function send(event) {
    event.preventDefault();
    if (sending || !draft.trim()) return;
    const payload = { contenido: draft.trim(), claveCliente: draftKey };
    setSending(true); setSendError('');
    try {
      const { mensaje } = await friendsRequest(`/${friend.amistad_id}/mensajes`, { method: 'POST', body: payload });
      onSent(payload.claveCliente);
      friendsChanged();
      if (!active.current) return;
      nearBottom.current = true;
      setMessages(previous => merge(previous, [mensaje]));
    } catch (err) { if (active.current) setSendError(err.message); }
    finally {
      if (active.current) {
        setSending(false);
        requestAnimationFrame(() => { if (active.current) input.current?.focus(); });
      }
    }
  }

  return <section className="friend-chat catalog-panel" aria-label={`Chat con ${friend.alias}`}>
    <header className="friend-chat-header">
      <button className="chat-icon-button chat-back" onClick={onClose} aria-label="Volver a amigos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h12"/></svg></button>
      <div className="chat-identity"><UserAvatar user={friend} size={40} className="friend-avatar" alt="" /><h2 ref={title} tabIndex={-1}>{friend.alias}</h2></div>
      <ChatActions onChallenge={() => setInviteOpen(true)} onClose={onClose} onReport={() => setReportOpen(true)} onRemove={onRemove} canReport={messages.length > 0} reported={reported || friend.reportado}/>
    </header>
    <p className="chat-report-notice" role="status">{reported ? 'Reporte guardado.' : ''}</p>
    {error && <div className="chat-error"><p className="form-error" role="alert">{error}</p><button className="text-link" onClick={() => setAttempt(value => value + 1)}>Volver a intentar</button></div>}
    <div className="chat-messages" ref={scroll} role="region" aria-label="Mensajes" tabIndex={0}
      onScroll={() => { const node = scroll.current; nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }}>
      {older && <button className="text-link chat-older" disabled={loadingOlder} onClick={loadOlder}>{loadingOlder ? 'Cargando…' : 'Mensajes anteriores'}</button>}
      {loading ? <p className="friends-empty" role="status">Cargando mensajes…</p> : !messages.length && !error ? <p className="friends-empty">Sin mensajes</p> : null}
      <ol className="chat-log" aria-label="Conversación" aria-live="polite" aria-relevant="additions">
        {messages.map(message => <li key={message.id} className={`chat-message${message.emisor_id === String(user.id) ? ' chat-message-own' : ''}`}>
          <span className="sr-only">{message.emisor_id === String(user.id) ? 'Tú' : friend.alias}: </span>
          {message.invitacion ? <DuelInvitation initial={message.invitacion} userId={user.id}/> : <p>{message.contenido}</p>}<time dateTime={message.enviado_en}>{dateTime.format(new Date(message.enviado_en))}</time>
        </li>)}
      </ol>
    </div>
    <form className="chat-compose" onSubmit={send}>
      {sendError && <p className="form-error" role="alert">{sendError}</p>}
      <label className="sr-only" htmlFor="chat-message">Mensaje para {friend.alias}</label>
      <textarea id="chat-message" ref={input} value={draft} maxLength={2000} rows={2} placeholder="Escribe un mensaje" disabled={sending}
        onChange={event => onDraftChange(event.target.value)} onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form.requestSubmit(); }
        }} />
      <button className="primary-button" disabled={sending || loading || !draft.trim()}>{sending ? 'Enviando…' : 'Enviar'}</button>
    </form>
    {inviteOpen && <DuelInviteDialog friend={friend} onClose={() => setInviteOpen(false)} onSent={message => {
      nearBottom.current = true;
      setMessages(previous => merge(previous, [message]));
      setInviteOpen(false);
      friendsChanged();
    }}/>}
    {reportOpen && <ChatReportDialog friendshipId={friend.amistad_id} onClose={() => setReportOpen(false)} onReported={() => { setReported(true); setReportOpen(false); friendsChanged(); }}/>}
  </section>;
}
