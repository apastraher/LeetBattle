import { useEffect, useLayoutEffect, useRef } from 'react';
import { minimalSetup, EditorView } from 'codemirror';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, rectangularSelection, crosshairCursor, dropCursor } from '@codemirror/view';
import { indentWithTab, indentSelection, redo, toggleLineComment } from '@codemirror/commands';
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, nextSnippetField, prevSnippetField, startCompletion } from '@codemirror/autocomplete';
import { java } from '@codemirror/lang-java';
import { HighlightStyle, indentUnit, syntaxHighlighting, foldGutter, foldKeymap, indentOnInput, bracketMatching } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { expandJavaSnippet, javaCompletions } from './javaCompletions.js';
import { openSearchPanel, searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { editorDefaults } from '../api/perfil.js';

const theme = EditorView.theme({
  '&': { backgroundColor: 'var(--color-fondo)', color: 'var(--color-texto)' },
  '&.cm-focused': { outline: '.1875rem solid var(--color-accion)', outlineOffset: '-.1875rem' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", monospace', lineHeight: '1.5', overflow: 'auto' },
  '.cm-content': { padding: '1rem 0', caretColor: 'var(--color-texto)' },
  '.cm-line': { padding: '0 1rem' },
  '.cm-gutters': { backgroundColor: 'var(--color-fondo)', color: 'var(--color-texto-secundario)', border: 'none' },
  // La selección se dibuja detrás del texto: una línea opaca la ocultaba.
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'color-mix(in srgb, var(--color-texto) 5%, transparent)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--color-texto)' },
  '.cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--color-accion) 28%, var(--color-fondo))' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--color-accion) 42%, var(--color-fondo))' },
  '.cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--color-accion) 22%, var(--color-fondo))', outline: '1px solid var(--color-texto-secundario)' },
  '.cm-panels, .cm-tooltip': { backgroundColor: 'var(--color-panel)', color: 'var(--color-texto)', borderColor: 'var(--color-texto-secundario)' },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--color-aviso) 25%, var(--color-fondo))' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--color-accion)', color: 'var(--color-sobre-accion)' },
  '.cm-completionDetail': { marginLeft: '.75rem', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '.875rem', fontStyle: 'normal' },
  '.cm-snippetField': { backgroundColor: 'color-mix(in srgb, var(--color-accion) 15%, transparent)' },
});
const highlighting = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--color-texto)', fontWeight: '700' },
  { tag: [tags.string, tags.character], color: 'var(--color-exito)' },
  { tag: tags.number, color: 'var(--color-aviso)' },
  { tag: tags.comment, color: 'var(--color-texto-secundario)', fontStyle: 'italic' },
  { tag: tags.typeName, color: 'var(--color-texto)', textDecoration: 'underline', textUnderlineOffset: '.2em' },
]);

function preferencesExtension(preferences) {
  return [EditorView.theme({ '&': { fontSize: `${preferences.fontSize / 16}rem` } }),
    indentUnit.of(' '.repeat(preferences.tabSize)), EditorState.tabSize.of(preferences.tabSize),
    preferences.lineNumbers ? [lineNumbers(), highlightActiveLineGutter()] : [],
    preferences.lineWrapping ? EditorView.lineWrapping : [],
    autocompletion({ override: [javaCompletions], activateOnTyping: preferences.autocomplete, icons: false, interactionDelay: 0 })];
}

export default function JavaEditor({ initialValue, onChange = () => {}, onSubmit = () => {}, preferences = editorDefaults, label = 'Código de la solución Java' }) {
  const host = useRef(null);
  const editor = useRef(null);
  const settings = useRef(new Compartment());
  const callbacks = useRef({ onChange, onSubmit });
  useLayoutEffect(() => { callbacks.current = { onChange, onSubmit }; });
  useEffect(() => {
    const view = new EditorView({ parent: host.current, state: EditorState.create({
      doc: initialValue,
      extensions: [
        Prec.highest(keymap.of([
          { key: 'Mod-Enter', run: () => { callbacks.current.onSubmit(); return true; } },
          { key: 'Mod-Shift-z', run: redo, preventDefault: true },
          { key: 'Tab', run: (editor) => nextSnippetField(editor) || acceptCompletion(editor) || expandJavaSnippet(editor) || indentWithTab.run(editor),
            shift: (editor) => prevSnippetField(editor) || indentWithTab.shift(editor) },
          { key: 'Mod-Space', run: startCompletion, preventDefault: true },
          { key: 'Mod-s', run: (editor) => { callbacks.current.onChange(editor.state.doc.toString()); return true; }, preventDefault: true },
          { key: 'Escape', run: (editor) => { editor.setTabFocusMode(2000); return false; } },
          { key: 'Mod-/', run: toggleLineComment, preventDefault: true },
          { key: 'Mod-h', run: (editor) => { openSearchPanel(editor); editor.dom.querySelector('input[name="replace"]')?.focus(); return true; }, preventDefault: true },
          { key: 'Shift-Alt-f', run: indentSelection, preventDefault: true },
        ])),
        minimalSetup, java(), foldGutter(), indentOnInput(), bracketMatching(), closeBrackets(),
        rectangularSelection(), crosshairCursor(), dropCursor(), highlightActiveLine(), highlightSelectionMatches(),
        EditorState.allowMultipleSelections.of(true), keymap.of([...closeBracketsKeymap, ...searchKeymap, ...foldKeymap, ...completionKeymap]),
        theme, syntaxHighlighting(highlighting), settings.current.of(preferencesExtension(preferences)),
        EditorState.phrases.of({ Find: 'Buscar', Replace: 'Sustituir', next: 'siguiente', previous: 'anterior', all: 'todo',
          'match case': 'distinguir mayúsculas', regexp: 'expresión regular', 'by word': 'palabra completa', replace: 'sustituir',
          'replace all': 'sustituir todo', close: 'cerrar', 'Go to line': 'Ir a la línea', go: 'ir',
          'Fold line': 'Plegar línea', 'Unfold line': 'Desplegar línea', autocomplete: 'completado' }),
        EditorView.contentAttributes.of({ role: 'textbox', 'aria-label': label,
          'aria-multiline': 'true', 'aria-describedby': 'editor-help', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
        EditorView.updateListener.of((update) => { if (update.docChanged) callbacks.current.onChange(update.state.doc.toString()); }),
      ],
    }) });
    editor.current = view;
    return () => { view.destroy(); editor.current = null; };
  }, []);
  useEffect(() => {
    editor.current?.dispatch({ effects: settings.current.reconfigure(preferencesExtension(preferences)) });
  }, [preferences]);
  return <div ref={host} className="java-editor" />;
}
