const shortcuts = [
  ['Tab / Mayús+Tab', 'Añadir o quitar sangría; recorrer los campos de una plantilla.'],
  ['Ctrl+Espacio', 'Abrir las sugerencias. Enter o Tab acepta; Esc cierra.'],
  ['Ctrl+Z / Ctrl+Mayús+Z', 'Deshacer y rehacer. En Windows también Ctrl+Y para rehacer.'],
  ['Ctrl+F / Ctrl+H', 'Buscar y sustituir.'],
  ['Ctrl+S', 'Guardar el borrador en este navegador; también se guarda al escribir.'],
  ['Ctrl+/', 'Comentar o descomentar líneas.'],
  ['Ctrl+D', 'Seleccionar la siguiente aparición de la palabra.'],
  ['Alt+↑ / Alt+↓', 'Mover líneas; añade Mayús para duplicarlas.'],
  ['Mayús+Alt+F', 'Reindentar las líneas seleccionadas.'],
  ['Ctrl+Enter', 'Enviar la solución.'],
  ['Esc, después Tab', 'Salir del editor con el teclado.'],
];

export default function EditorHelp() {
  return <details className="editor-shortcuts">
    <summary>Atajos y plantillas Java</summary>
    <p>Escribe <code>for</code>, <code>foreach</code>, <code>sout</code>, <code>if</code>, <code>while</code> o <code>main</code> y elige una sugerencia. Tab avanza por los campos de la plantilla y Mayús+Tab vuelve al anterior.</p>
    <dl>{shortcuts.map(([keys, action]) => <div key={keys}><dt><kbd>{keys}</kbd></dt><dd>{action}</dd></div>)}</dl>
    <p>En macOS usa ⌘ en los atajos indicados con Ctrl, salvo el de abrir sugerencias, que usa Ctrl+Espacio.</p>
  </details>;
}
