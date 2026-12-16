import { useEffect, useId, useRef, useState } from 'react';

function ActionIcon({ action }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {action === 'close' ? <><path d="M20 11v6a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h6M16 3l5 5m0-5-5 5" /></>
      : action === 'challenge' ? <path d="m5 3 16 16-2 2L3 5V3h2Zm14 0L3 19l2 2L21 5V3h-2ZM2 16l6 6m8 0 6-6"/>
      : action === 'report' ? <><path d="M5 21V4m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></>
        : <><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a7 7 0 0 1 14 0v2m1-12h5" /></>}
  </svg>;
}

export default function ChatActions({ onClose, onChallenge, onReport, onRemove, canReport, reported }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null), trigger = useRef(null), menu = useRef(null), initialFocus = useRef(0);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const items = [...menu.current.querySelectorAll('[role="menuitem"]')].filter(item => !item.disabled);
    items[initialFocus.current === -1 ? items.length - 1 : 0]?.focus();
    function outside(event) { if (!container.current?.contains(event.target)) setOpen(false); }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function keyboard(event) {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); return;
    }
    const items = [...menu.current.querySelectorAll('[role="menuitem"]')].filter(item => !item.disabled);
    const index = items.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : event.key === 'ArrowDown' ? (index + 1) % items.length : event.key === 'ArrowUp' ? (index - 1 + items.length) % items.length : null;
    if (next !== null) { event.preventDefault(); items[next]?.focus(); }
  }
  function select(action) {
    setOpen(false);
    trigger.current?.focus();
    action();
  }

  return <div ref={container} className="chat-actions" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button ref={trigger} className="chat-icon-button" type="button" aria-label="Opciones del chat" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { initialFocus.current = 0; setOpen(value => !value); }} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); initialFocus.current = event.key === 'ArrowUp' ? -1 : 0; setOpen(true); }
      }}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="12" cy="19" r="1.75"/></svg>
    </button>
    {open && <div ref={menu} id={id} role="menu" aria-label="Opciones del chat" className="chat-actions-menu" onKeyDown={keyboard}>
      <button role="menuitem" tabIndex={-1} onClick={() => select(onClose)}><ActionIcon action="close"/>Cerrar chat</button>
      <button role="menuitem" tabIndex={-1} onClick={() => select(onChallenge)}><ActionIcon action="challenge"/>Retar a duelo</button>
      <button role="menuitem" tabIndex={-1} disabled={!canReport || reported} onClick={() => select(onReport)}><ActionIcon action="report"/>{reported ? 'Chat reportado' : 'Reportar chat'}</button>
      <div role="separator" className="chat-actions-separator"/>
      <button role="menuitem" tabIndex={-1} className="chat-action-danger" onClick={() => select(onRemove)}><ActionIcon action="remove"/>Eliminar amigo</button>
    </div>}
  </div>;
}
