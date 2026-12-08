import { lazy, Suspense, useState } from 'react';
import { editorDefaults, profileRequest } from '../api/perfil.js';
import PracticePanels, { layoutFromPreferences } from './PracticePanels.jsx';

const JavaEditor = lazy(() => import('./JavaEditor.jsx'));
const sample = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        int a = entrada.nextInt();
        int b = entrada.nextInt();
        System.out.println(a + b);
        // 0 O o · 1 l I · { } [ ] ( ) < > != · ñ á é í ó ú
    }
}
`;
const layouts = [['right', 'Editor a la derecha'], ['left', 'Editor a la izquierda'], ['stacked-left', 'Editor arriba'], ['stacked', 'Editor abajo']];

function LayoutDrawing({ mode }) {
  const stacked = mode.startsWith('stacked');
  const editorFirst = mode === 'left' || mode === 'stacked-left';
  return <span className={`editor-layout-drawing ${stacked ? 'is-stacked' : ''}`} aria-hidden="true">
    {[0, 1].map((index) => <span key={index} className={(index === 0) === editorFirst ? 'drawing-code' : 'drawing-statement'}>
      {(index === 0) === editorFirst ? <><b>&lt;/&gt;</b><i /><i /></> : <><i /><i /><i /></>}
    </span>)}
  </span>;
}

export default function EditorSettings({ profile, onChange }) {
  const [settings, setSettings] = useState(profile.editor);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const changed = Object.keys(editorDefaults).some((key) => settings[key] !== profile.editor[key]);
  const layout = layoutFromPreferences(settings);
  function update(key, value) { setSettings((current) => ({ ...current, [key]: value })); setMessage(''); }
  function changeLayout(value) {
    setSettings((current) => {
      const next = typeof value === 'function' ? value(layoutFromPreferences(current)) : value;
      return { ...current, layout: next.stacked ? next.side === 'left' ? 'stacked-left' : 'stacked' : next.side,
        editorWidth: Math.round(next.editorWidth * 2) / 2 };
    });
    setMessage('');
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const { profile: value } = await profileRequest('/editor', settings);
      onChange(value);
      try { localStorage.removeItem(`leetbattle:practica:paneles:${profile.id}`); } catch { /* La preferencia principal está en el servidor. */ }
      setMessage('Preferencias guardadas. Se aplicarán al abrir tus ejercicios.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="profile-card editor-studio" aria-labelledby="editor-settings-title">
    <div className="profile-section-heading"><div><p className="hero-eyebrow">Programa a tu manera</p><h2 id="editor-settings-title">Tu editor por defecto</h2></div><span className="editor-save-state">{changed ? 'Cambios sin guardar' : 'Preferencias guardadas'}</span></div>
    <p>Prepara tu espacio como si estuvieras resolviendo un ejercicio. Mueve los paneles, ajusta el editor y prueba a escribir: los cambios se ven al momento.</p>
    <form onSubmit={save} className="profile-form editor-studio-form" aria-busy={busy}>
      <fieldset disabled={busy} className="editor-layout-picker"><legend>Distribución inicial</legend><div className="editor-layout-options">
        {layouts.map(([mode, label]) => <button key={mode} type="button" aria-pressed={settings.layout === mode} aria-controls="practice-panels" onClick={() => update('layout', mode)}><LayoutDrawing mode={mode} /><span>{label}</span><span className="editor-layout-selected" aria-hidden="true">{settings.layout === mode ? '✓' : ''}</span></button>)}
      </div></fieldset>
      <fieldset disabled={busy} className="editor-appearance"><legend className="sr-only">Aspecto y ayudas del editor</legend>
        <div className="editor-adjustments">
          <div className="editor-font-control"><label htmlFor="editor-font">Tamaño de letra <span className="editor-control-value" aria-hidden="true">{settings.fontSize} px</span></label><div><button type="button" className="editor-step-button" aria-label="Reducir tamaño de letra" disabled={busy || settings.fontSize <= 12} onClick={() => update('fontSize', settings.fontSize - 1)}>A−</button><input id="editor-font" aria-label="Tamaño de letra" type="range" min="12" max="24" step="1" value={settings.fontSize} onChange={(event) => update('fontSize', Number(event.target.value))} /><button type="button" className="editor-step-button" aria-label="Aumentar tamaño de letra" disabled={busy || settings.fontSize >= 24} onClick={() => update('fontSize', settings.fontSize + 1)}>A+</button></div></div>
          <div className="editor-indent-control" role="group" aria-label="Sangría"><span>Sangría</span><div>{[2, 4, 8].map((size) => <button key={size} type="button" aria-pressed={settings.tabSize === size} onClick={() => update('tabSize', size)}>{size} espacios</button>)}</div></div>
        </div>
        <div className="editor-feature-options">{[['lineNumbers', 'Mostrar números de línea', '01 02'], ['lineWrapping', 'Ajustar líneas largas', '↵'], ['autocomplete', 'Abrir sugerencias al escribir', '{ }']].map(([key, label, icon]) => <label key={key}><span className="editor-feature-icon" aria-hidden="true">{icon}</span><span>{label}</span><input type="checkbox" aria-label={label} checked={settings[key]} onChange={(event) => update(key, event.target.checked)} /></label>)}</div>
      </fieldset>
      <div className="editor-workspace">
        <div className="editor-preview-heading"><span>Tu espacio de trabajo</span><span>Vista previa interactiva · Java 21</span></div>
        <PracticePanels preferences={settings} layout={layout} onLayoutChange={changeLayout} hideControls disabled={busy}
          renderStatement={(handle) => <section className="workspace-panel editor-sample-statement" aria-labelledby="sample-statement-title"><div className="workspace-panel-heading"><div className="panel-title">{handle}<h3 id="sample-statement-title">Enunciado</h3></div><span>Ejemplo</span></div><div className="statement-body"><span className="difficulty difficulty-facil">Fácil</span><h4>Suma de dos números</h4><p>Lee dos números enteros y muestra su suma.</p><div className="editor-example"><span>Entrada</span><pre>3 5</pre><span>Salida esperada</span><pre>8</pre></div><p className="editor-sample-note">Un ejemplo para ajustar tu espacio. Puedes escribir en el editor sin enviar una solución.</p></div></section>}
          renderSolution={(handle) => <section className="workspace-panel editor-sample-solution" aria-labelledby="sample-solution-title"><div className="workspace-panel-heading"><div className="panel-title">{handle}<h3 id="sample-solution-title">Tu solución</h3></div><span>Java 21</span></div><div className="editor-filebar"><span>Main.java</span><span>Escribe para probar</span></div><Suspense fallback={<p role="status">Cargando vista previa…</p>}><JavaEditor initialValue={sample} preferences={settings} label="Vista previa del editor Java" /></Suspense><div className="editor-preview-statusbar"><span>Java · UTF-8</span><span>{settings.tabSize} espacios · {settings.fontSize} px</span></div></section>} />
        <div className="editor-width-control"><label htmlFor="editor-width">Ancho del editor <span className="editor-control-value" aria-hidden="true">{settings.editorWidth} %</span></label><input id="editor-width" aria-label="Ancho del editor" type="range" min="30" max="70" step="0.5" disabled={busy || layout.stacked} value={settings.editorWidth} onChange={(event) => update('editorWidth', Number(event.target.value))} /><span>{layout.stacked ? 'Los paneles apilados ocupan todo el ancho.' : 'También puedes arrastrar el separador.'}</span></div>
      </div>
      <p id="editor-help" className="field-hint editor-keyboard-help">Ctrl+Espacio abre las sugerencias manualmente. Para salir del editor, pulsa Esc y después Tab. El código de prueba no se guarda en tus ejercicios.</p>
      <div className="editor-save-footer">{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="profile-success" role="status">{message}</p>}
        <div className="profile-form-footer"><div className="editor-reset-actions"><button type="button" className="text-link" disabled={busy || !changed} onClick={() => { setSettings({ ...profile.editor }); setMessage('Cambios descartados.'); setError(''); }}>Descartar cambios</button><button type="button" className="text-link" disabled={busy} onClick={() => { setSettings({ ...editorDefaults }); setMessage('Valores iniciales recuperados. Guarda para aplicarlos.'); }}>Restablecer valores</button></div><button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy}>{busy ? 'Guardando…' : 'Guardar preferencias'}</button></div>
      </div>
      <p className="editor-settings-note">Tus preferencias se guardan en la cuenta y se aplican al abrir ejercicios en cualquier dispositivo. Quedan preparadas para los futuros duelos.</p>
    </form>
  </section>;
}
