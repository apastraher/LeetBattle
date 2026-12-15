import { useEffect, useState } from 'react';
import { friendsChangedEvent, friendsRequest } from '../api/amistades.js';

export default function FriendsNotice() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const data = await friendsRequest('/resumen', { signal: controller.signal });
        if (!controller.signal.aborted) setCount(data.solicitudes + data.mensajes);
      } catch { /* La pantalla de amigos permite consultar y reintentar los errores. */ }
      finally { busy = false; }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener(friendsChangedEvent, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener(friendsChangedEvent, refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return count > 0 ? <span className="friends-count"><span aria-hidden="true">{count > 99 ? '99+' : count}</span><span className="sr-only">{count} notificaciones</span></span> : null;
}
