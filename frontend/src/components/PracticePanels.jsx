import { useEffect, useRef, useState } from 'react';

const defaults = { side: 'right', stacked: false, editorWidth: 52.5 };
const clamp = (value) => Math.min(70, Math.max(30, value));

function readLayout(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('leetbattle:practica:paneles:invitado'));
    if (!saved) return defaults;
    return { side: saved.side === 'left' ? 'left' : 'right', stacked: saved.stacked === true,
      editorWidth: Number.isFinite(saved.editorWidth) ? clamp(saved.editorWidth) : defaults.editorWidth };
  } catch { return defaults; }
}

function LayoutIcon({ mode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    {mode === 'stacked' ? <><path d="M3 12h18M7 8h7M7 16h10" /></> : <><path d="M12 4v16" /><path d={mode === 'left' ? 'm6 10 2 2-2 2m4-4v4' : 'm15 10 2 2-2 2m4-4v4'} /></>}
  </svg>;
}

export default function PracticePanels({ userId, renderStatement, renderSolution }) {
  const storageKey = `leetbattle:practica:paneles:${userId || 'invitado'}`;
  const [layout, setLayout] = useState(() => readLayout(storageKey));
  const [saved, setSaved] = useState(true);
  const [dragging, setDragging] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [resizing, setResizing] = useState(false);
  const grid = useRef(null);
  const resizeBounds = useRef(null);
  const firstWidth = layout.side === 'left' ? layout.editorWidth : 100 - layout.editorWidth;

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(layout)); setSaved(true); }
    catch { setSaved(false); }
  }, [storageKey, layout]);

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
    return <button type="button" className="panel-drag-handle" draggable aria-label={`Mover ${name === 'statement' ? 'enunciado' : 'editor'}`}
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
        if (!dragging || dragging === name) return;
        event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(name);
      }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null); }}
      onDrop={(event) => {
        if (!dragging) return;
        event.preventDefault();
        if (event.dataTransfer.getData('application/x-leetbattle-panel') === dragging && dragging !== name) swapPanels();
        setDragging(null); setDropTarget(null);
      }}>
      {render(handle(name))}
    </div>;
  }
  const statement = panel('statement', renderStatement);
  const solution = panel('solution', renderSolution);
  const separator = <div key="separator" className="panel-separator" role="separator" tabIndex={0} aria-label="Ancho de los paneles"
    aria-orientation="vertical" aria-valuemin={30} aria-valuemax={70} aria-valuenow={Math.round(firstWidth)}
    aria-valuetext={`${Math.round(layout.editorWidth)} % para el editor`} aria-controls="practice-panels"
    title="Arrastra para ajustar el ancho. Doble clic para equilibrar. Usa también las flechas."
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      resizeBounds.current = grid.current.getBoundingClientRect();
      event.currentTarget.setPointerCapture(event.pointerId); setResizing(true);
    }}
    onPointerMove={(event) => {
      const bounds = resizeBounds.current;
      if (bounds) setFirstWidth(100 * (event.clientX - bounds.left) / bounds.width);
    }}
    onPointerUp={stopResize} onPointerCancel={stopResize} onLostPointerCapture={() => { resizeBounds.current = null; setResizing(false); }}
    onDoubleClick={() => setFirstWidth(50)}
    onKeyDown={(event) => {
      const width = { ArrowLeft: firstWidth - 2, ArrowRight: firstWidth + 2, Home: 30, End: 70 }[event.key];
      if (width !== undefined) { event.preventDefault(); setFirstWidth(width); }
    }}><span aria-hidden="true" /></div>;

  return <>
    <div className="practice-customization">
      <div className="layout-options" role="group" aria-label="Distribución de los paneles">
        <span>Distribución</span>
        {[['left', 'Editor a la izquierda'], ['right', 'Editor a la derecha'], ['stacked', 'Paneles apilados']].map(([mode, label]) => <button key={mode}
          type="button" aria-label={label} title={label} aria-controls="practice-panels"
          aria-pressed={mode === 'stacked' ? layout.stacked : !layout.stacked && layout.side === mode}
          onClick={() => setLayout((value) => mode === 'stacked' ? { ...value, stacked: true } : { ...value, side: mode, stacked: false })}>
          <LayoutIcon mode={mode} />
        </button>)}
      </div>
      <p id="panel-layout-help">Arrastra o pulsa el asa para intercambiar los paneles. <span className="resize-help">Mueve el separador para ajustar el ancho.</span></p>
      <button type="button" className="text-link layout-reset" onClick={() => setLayout(defaults)}>Restablecer</button>
      {!saved && <p className="layout-save-error" role="status">No se ha podido guardar la distribución en este navegador.</p>}
    </div>
    <div id="practice-panels" ref={grid} className="practice-layout" data-layout={layout.stacked ? 'stacked' : 'columns'}
      data-resizing={resizing || undefined} data-dragging={dragging || undefined}
      style={{ '--practice-first-size': `${firstWidth}fr`, '--practice-second-size': `${100 - firstWidth}fr` }}>
      {layout.side === 'left' ? [solution, separator, statement] : [statement, separator, solution]}
    </div>
  </>;
}
