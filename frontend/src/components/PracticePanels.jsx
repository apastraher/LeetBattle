import { useEffect, useRef, useState } from 'react';
import useMediaQuery from '../hooks/useMediaQuery.js';

const defaults = { side: 'right', stacked: false, editorWidth: 52.5 };
const clamp = (value) => Math.min(70, Math.max(30, value));

export function layoutFromPreferences(preferences) {
  return preferences ? { side: ['left', 'stacked-left'].includes(preferences.layout) ? 'left' : 'right',
    stacked: preferences.layout.startsWith('stacked'), editorWidth: preferences.editorWidth } : defaults;
}

function readLayout(key, initial) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved) return initial;
    // Los valores nuevos de la cuenta sustituyen los ajustes de trabajo anteriores.
    if (saved.defaultSignature !== JSON.stringify(initial) && (saved.defaultSignature || JSON.stringify(initial) !== JSON.stringify(defaults))) return initial;
    return { side: saved.side === 'left' ? 'left' : 'right', stacked: saved.stacked === true,
      editorWidth: Number.isFinite(saved.editorWidth) ? clamp(saved.editorWidth) : initial.editorWidth };
  } catch { return initial; }
}

function LayoutIcon({ mode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    {mode === 'stacked' ? <><path d="M3 12h18M7 8h7M7 16h10" /></> : <><path d="M12 4v16" /><path d={mode === 'left' ? 'm6 10 2 2-2 2m4-4v4' : 'm15 10 2 2-2 2m4-4v4'} /></>}
  </svg>;
}

export default function PracticePanels({ userId, preferences, layout: controlledLayout, onLayoutChange, hideControls = false, disabled = false, renderStatement, renderSolution }) {
  const mobile=useMediaQuery('(max-width: 64rem)')&&!hideControls;
  const storageKey = `leetbattle:practica:paneles:${userId || 'invitado'}`;
  const initial = layoutFromPreferences(preferences);
  const defaultSignature = JSON.stringify(initial);
  const [localLayout, setLocalLayout] = useState(() => controlledLayout ?? readLayout(storageKey, initial));
  const layout = controlledLayout ?? localLayout;
  const setLayout = onLayoutChange ?? setLocalLayout;
  const [saved, setSaved] = useState(true);
  const [dragging, setDragging] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [resizing, setResizing] = useState(false);
  const grid = useRef(null);
  const resizeBounds = useRef(null);
  const firstWidth = layout.side === 'left' ? layout.editorWidth : 100 - layout.editorWidth;

  useEffect(() => {
    if (controlledLayout) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ ...layout, defaultSignature })); setSaved(true); }
    catch { setSaved(false); }
  }, [storageKey, layout, defaultSignature, controlledLayout]);

  function swapPanels() {
    setLayout((value) => ({ ...value, side: value.side === 'left' ? 'right' : 'left' }));
  }
  function setFirstWidth(width) {
    setLayout((value) => ({ ...value, editorWidth: value.side === 'left' ? clamp(width) : 100 - clamp(width) }));
  }
  function stopResize(event) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    resizeBounds.current = null;
    setResizing(false);
  }
  function handle(name) {
    if(mobile)return null;
    return <button type="button" className="panel-drag-handle" draggable={!disabled} disabled={disabled} aria-label={`Mover ${name === 'statement' ? 'enunciado' : 'editor'}`}
      title="Arrastra hasta el otro panel o pulsa para intercambiar posiciones" aria-describedby="panel-layout-help"
      onClick={swapPanels}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('application/x-leetbattle-panel', name);
        setDragging(name);
      }}
      onDragEnd={() => { setDragging(null); setDropTarget(null); }}>
      <svg viewBox="0 0 20 24" fill="currentColor" aria-hidden="true">{[7, 13].flatMap((x) => [6, 12, 18].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}</svg>
    </button>;
  }
  function panel(name, render) {
    return <div key={name} className={`practice-panel${dropTarget === name ? ' practice-panel-drop' : ''}`} data-panel={name}
      onDragOver={(event) => {
        if (disabled || !dragging || dragging === name) return;
        event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(name);
      }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null); }}
      onDrop={(event) => {
        if (disabled || !dragging) return;
        event.preventDefault();
        if (event.dataTransfer.getData('application/x-leetbattle-panel') === dragging && dragging !== name) swapPanels();
        setDragging(null); setDropTarget(null);
      }}>
      {render(handle(name))}
    </div>;
  }
  const statement = panel('statement', renderStatement);
  const solution = panel('solution', renderSolution);
  const separator = <div key="separator" className="panel-separator" role="separator" tabIndex={disabled ? -1 : 0} aria-label="Ancho de los paneles" aria-disabled={disabled || undefined}
    aria-orientation="vertical" aria-valuemin={30} aria-valuemax={70} aria-valuenow={Math.round(firstWidth)}
    aria-valuetext={`${Math.round(layout.editorWidth)} % para el editor`} aria-controls="practice-panels"
    title="Arrastra para ajustar el ancho. Doble clic para equilibrar. Usa también las flechas."
    onPointerDown={(event) => {
      if (disabled || event.button !== 0) return;
      event.preventDefault();
      resizeBounds.current = grid.current.getBoundingClientRect();
      event.currentTarget.setPointerCapture(event.pointerId); setResizing(true);
    }}
    onPointerMove={(event) => {
      const bounds = resizeBounds.current;
      if (bounds) setFirstWidth(100 * (event.clientX - bounds.left) / bounds.width);
    }}
    onPointerUp={stopResize} onPointerCancel={stopResize} onLostPointerCapture={() => { resizeBounds.current = null; setResizing(false); }}
    onDoubleClick={() => { if (!disabled) setFirstWidth(50); }}
    onKeyDown={(event) => {
      if (disabled) return;
      const width = { ArrowLeft: firstWidth - 2, ArrowRight: firstWidth + 2, Home: 30, End: 70 }[event.key];
      if (width !== undefined) { event.preventDefault(); setFirstWidth(width); }
    }}><span aria-hidden="true" /></div>;

  return <>
    {mobile?<p className="mobile-workspace-help">Enunciado, código y resultado. Tu distribución de escritorio se conserva.</p>:hideControls ? <p id="panel-layout-help" className="editor-preview-help">Arrastra o pulsa las asas para mover los paneles. <span className="resize-help">Arrastra el separador para ajustar el ancho.</span></p> : <div className="practice-customization">
      <div className="layout-options" role="group" aria-label="Distribución de los paneles">
        <span>Distribución</span>
        {[['left', 'Editor a la izquierda'], ['right', 'Editor a la derecha'], ['stacked', 'Paneles apilados']].map(([mode, label]) => <button key={mode}
          type="button" disabled={disabled} aria-label={label} title={label} aria-controls="practice-panels"
          aria-pressed={mode === 'stacked' ? layout.stacked : !layout.stacked && layout.side === mode}
          onClick={() => setLayout((value) => mode === 'stacked' ? { ...value, stacked: true } : { ...value, side: mode, stacked: false })}>
          <LayoutIcon mode={mode} />
        </button>)}
      </div>
      <p id="panel-layout-help">Arrastra o pulsa el asa para intercambiar los paneles. <span className="resize-help">Mueve el separador para ajustar el ancho.</span></p>
      <button type="button" disabled={disabled} className="text-link layout-reset" onClick={() => setLayout(initial)}>Restablecer</button>
      {!saved && <p className="layout-save-error" role="status">No se ha podido guardar la distribución en este navegador.</p>}
    </div>}
    <div id="practice-panels" ref={grid} className="practice-layout" data-layout={mobile||layout.stacked ? 'stacked' : 'columns'}
      data-resizing={resizing || undefined} data-dragging={dragging || undefined}
      style={{ '--practice-first-size': `${firstWidth}fr`, '--practice-second-size': `${100 - firstWidth}fr` }}>
      {!mobile&&layout.side === 'left' ? [solution, separator, statement] : [statement, separator, solution]}
    </div>
  </>;
}
