import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout.jsx';
import UserAvatar from '../components/UserAvatar.jsx';
import FriendChat from '../components/FriendChat.jsx';
import { friendsChanged, friendsChangedEvent, friendsRequest } from '../api/amistades.js';

export default function FriendsPage({ user, onLogout }) {
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('amigos');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [remove, setRemove] = useState(null);
  const [removeError, setRemoveError] = useState('');
  const dialog = useRef(null), previousFocus = useRef(null);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const selectedFriend = relationships.find(friend => friend.amistad_id === selected && friend.estado === 'aceptada');
  const friends = relationships.filter(friend => friend.estado === 'aceptada');
  const incoming = relationships.filter(friend => friend.estado === 'pendiente' && !friend.enviada);
  const outgoing = relationships.filter(friend => friend.estado === 'pendiente' && friend.enviada);

  useEffect(() => { document.title = 'Amigos · LeetBattle'; }, []);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await friendsRequest('', { signal: controller.signal });
        if (!controller.signal.aborted) { setRelationships(data.amistades); setError(''); }
      } catch (err) { if (!controller.signal.aborted) setError(err.message); }
      finally { pending = false; if (!controller.signal.aborted) setLoading(false); }
    }
    load();
    const timer = setInterval(load, 5000);
    document.addEventListener('visibilitychange', load);
    // Los mensajes leídos solo requieren actualizar la lista; no reiniciar la búsqueda.
    window.addEventListener(friendsChangedEvent, load);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', load); window.removeEventListener(friendsChangedEvent, load); };
  }, [revision]);

  useEffect(() => {
    if (selected && !loading && !selectedFriend && !error) { setSelected(null); setNotice('La amistad ya no está disponible.'); }
  }, [selected, selectedFriend, loading, error]);

  useEffect(() => {
    const controller = new AbortController();
    setResults([]); setSearchError('');
    if (tab !== 'buscar' || query.trim().length < 2) { setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await friendsRequest(`/usuarios?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
        if (!controller.signal.aborted) setResults(data.usuarios);
      } catch (err) { if (!controller.signal.aborted) setSearchError(err.message); }
      finally { if (!controller.signal.aborted) setSearching(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, tab, revision]);

  useEffect(() => {
    if (!remove) return;
    previousFocus.current = document.activeElement;
    const node = dialog.current;
    node.showModal();
    return () => { node.close(); previousFocus.current?.focus(); };
  }, [remove]);

  async function act(path, method, body, success) {
    if (busy) return false;
    setBusy(true); setNotice(''); setError('');
    try {
      await friendsRequest(path, { method, body });
      setNotice(success); refresh(); friendsChanged();
      return true;
    } catch (err) { setError(err.message); return false; }
    finally { setBusy(false); }
  }

  async function deleteFriend() {
    if (busy) return;
    setBusy(true); setRemoveError('');
    try {
      await friendsRequest(`/${remove.amistad_id}`, { method: 'DELETE', body: {} });
      if (selected === remove.amistad_id) setSelected(null);
      setDrafts(previous => { const next = { ...previous }; delete next[remove.amistad_id]; return next; });
      setRelationships(previous => previous.filter(friend => friend.amistad_id !== remove.amistad_id));
      setRemove(null); setNotice('Amigo eliminado.'); refresh(); friendsChanged();
    } catch (err) { setRemoveError(err.message); }
    finally { setBusy(false); }
  }

  function openChat(friend) { setSelected(friend.amistad_id); setTab('amigos'); setNotice(''); }
  function playerRow(player, actions, extra) {
    return <li key={player.id} className="friend-row">
      <UserAvatar user={player} size={40} className="friend-avatar" alt="" />
      <div className="friend-details"><strong>{player.alias}</strong><span>{extra || `${new Intl.NumberFormat('es-ES').format(player.puntuacion)} pts`}</span></div>
      <div className="friend-actions">{actions}</div>
    </li>;
  }

  return <SiteLayout user={user} onLogout={onLogout}>
    <main id="contenido" className="exercises-content friends-content" tabIndex={-1}>
      <div className="catalog-heading"><h1>Amigos</h1><Link className="text-link" to="/clasificacion?ambito=amigos">Ver clasificación</Link></div>
      {error && <div className="friends-feedback"><p className="form-error" role="alert">{error}</p><button className="text-link" onClick={refresh}>Volver a intentar</button></div>}
      <p className="friends-notice" role="status">{notice}</p>
      <div className={`friends-layout${selectedFriend ? ' has-chat' : ''}`}>
        <section className="friends-panel catalog-panel" aria-label="Gestión de amigos">
          <div className="ranking-scopes friends-tabs" role="group" aria-label="Ver amigos">
            <button aria-pressed={tab === 'amigos'} onClick={() => setTab('amigos')}>Amigos <span className="friends-tab-count">{friends.length}</span></button>
            <button aria-pressed={tab === 'solicitudes'} onClick={() => setTab('solicitudes')}>Solicitudes{incoming.length > 0 && <span className="friends-count">{incoming.length}</span>}</button>
            <button aria-pressed={tab === 'buscar'} onClick={() => setTab('buscar')}>Buscar</button>
          </div>
          {loading ? <p className="friends-empty" role="status">Cargando amigos…</p> : <>
            {tab === 'amigos' && (friends.length ? <ul className="friends-list">{friends.map(friend => <li key={friend.id}>
              <button id={`friend-${friend.amistad_id}`} className="friend-chat-link" aria-pressed={selected === friend.amistad_id} onClick={() => openChat(friend)}>
                <UserAvatar user={friend} size={40} className="friend-avatar" alt="" />
                <span className="friend-details"><strong>{friend.alias}</strong><span>{friend.ultimo_mensaje ? `Último mensaje: ${new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(friend.ultimo_mensaje))}` : `${friend.puntuacion} pts`}</span></span>
                {friend.sin_leer > 0 && <span className="friends-count" aria-label={`${friend.sin_leer} ${friend.sin_leer === 1 ? 'mensaje' : 'mensajes'} sin leer`}>{friend.sin_leer}</span>}
                <span className="friend-open" aria-hidden="true">→</span>
              </button>
            </li>)}</ul> : <div className="friends-empty"><p>Aún no tienes amigos.</p><button className="secondary-button" onClick={() => setTab('buscar')}>Buscar usuarios</button></div>)}
            {tab === 'solicitudes' && <div className="friend-requests">
              <h2>Recibidas</h2>
              {incoming.length ? <ul className="friends-list">{incoming.map(friend => playerRow(friend, <>
                <button className="secondary-button" disabled={busy} onClick={() => act(`/${friend.amistad_id}/aceptar`, 'POST', {}, 'Solicitud aceptada.')}>Aceptar</button>
                <button className="text-link" disabled={busy} onClick={() => act(`/${friend.amistad_id}`, 'DELETE', {}, 'Solicitud rechazada.')}>Rechazar</button>
              </>))}</ul> : <p className="friends-empty">No tienes solicitudes recibidas.</p>}
              <h2>Enviadas</h2>
              {outgoing.length ? <ul className="friends-list">{outgoing.map(friend => playerRow(friend,
                <button className="text-link" disabled={busy} onClick={() => act(`/${friend.amistad_id}`, 'DELETE', {}, 'Solicitud cancelada.')}>Cancelar</button>, 'Pendiente'))}</ul> : <p className="friends-empty">No tienes solicitudes enviadas.</p>}
            </div>}
            {tab === 'buscar' && <div className="friend-search">
              <div className="field"><label htmlFor="friend-search">Buscar usuario</label><input id="friend-search" type="search" value={query} maxLength={64} onChange={event => setQuery(event.target.value)} placeholder="Alias" /></div>
              {searchError && <div className="friends-empty"><p className="form-error" role="alert">{searchError}</p><button className="text-link" onClick={refresh}>Volver a intentar</button></div>}
              {searching ? <p className="friends-empty" role="status">Buscando…</p> : query.trim().length < 2 ? <p className="friends-empty">Escribe al menos 2 caracteres.</p> : !results.length && !searchError ? <p className="friends-empty" role="status">No hay coincidencias.</p> : null}
              <ul className="friends-list">{results.map(player => {
                const current = relationships.find(friend => friend.id === player.id) || {};
                return playerRow(player, current.estado === 'aceptada'
                  ? <button className="secondary-button" onClick={() => openChat(current)}>Chat</button>
                  : current.estado === 'pendiente' ? <span className="friend-pending">{current.enviada ? 'Solicitud enviada' : 'Solicitud recibida'}</span>
                    : <button className="secondary-button" disabled={busy} onClick={() => act('', 'POST', { usuarioId: player.id }, 'Solicitud enviada.')}>Añadir</button>);
              })}</ul>
              {results.length === 20 && <p className="friends-search-limit">Se muestran los primeros 20 resultados.</p>}
            </div>}
          </>}
        </section>
        {selectedFriend ? <FriendChat key={selectedFriend.amistad_id} friend={selectedFriend} user={user}
          draft={drafts[selected]?.contenido || ''} draftKey={drafts[selected]?.claveCliente}
          onDraftChange={value => setDrafts(previous => ({ ...previous, [selected]: { contenido: value, claveCliente: crypto.randomUUID() } }))}
          onSent={key => setDrafts(previous => {
            if (previous[selected]?.claveCliente !== key) return previous;
            const next = { ...previous }; delete next[selected]; return next;
          })}
          onClose={() => { const id = selected; setSelected(null); requestAnimationFrame(() => document.getElementById(`friend-${id}`)?.focus()); }}
          onRemove={() => { setRemoveError(''); setRemove(selectedFriend); }} onUnavailable={refresh} />
          : <section className="friend-chat-placeholder catalog-panel" aria-label="Chat"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M38 31a5 5 0 0 1-5 5H20L9 42V12a5 5 0 0 1 5-5h19a5 5 0 0 1 5 5Z"/><path d="M17 18h14M17 25h10"/></svg><p>Selecciona un amigo para abrir el chat.</p></section>}
      </div>
      {remove && <dialog ref={dialog} className="recovery-dialog" aria-labelledby="remove-friend-title" aria-describedby="remove-friend-description" onCancel={event => { event.preventDefault(); if (!busy) setRemove(null); }}>
        <h2 id="remove-friend-title">¿Eliminar a {remove.alias}?</h2><p id="remove-friend-description">También se eliminará vuestra conversación.</p>
        {removeError && <p className="form-error" role="alert">{removeError}</p>}
        <div className="friend-confirm-actions"><button className="secondary-button" autoFocus disabled={busy} onClick={() => setRemove(null)}>Cancelar</button><button className="secondary-button friend-danger" disabled={busy} onClick={deleteFriend}>{busy ? 'Eliminando…' : 'Eliminar amigo'}</button></div>
      </dialog>}
    </main>
  </SiteLayout>;
}
