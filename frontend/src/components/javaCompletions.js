import { CompletionContext, snippetCompletion } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';

const templates = [
  ['for', 'Bucle con contador', 'for (int ${1:i} = 0; ${1:i} < ${2:limite}; ${1:i}++) {\n\t${0}\n}'],
  ['fori', 'Bucle con contador', 'for (int ${1:i} = 0; ${1:i} < ${2:limite}; ${1:i}++) {\n\t${0}\n}'],
  ['foreach', 'Recorrer una colección', 'for (${1:String} ${2:elemento} : ${3:elementos}) {\n\t${0}\n}'],
  ['sout', 'Escribir en la salida estándar', 'System.out.println(${0});'],
  ['sysout', 'Escribir en la salida estándar', 'System.out.println(${0});'],
  ['System.out.println', 'Escribir una línea', 'System.out.println(${0});'],
  ['System.out.print', 'Escribir sin salto de línea', 'System.out.print(${0});'],
  ['if', 'Condición', 'if (${1:condicion}) {\n\t${0}\n}'],
  ['ifelse', 'Condición y alternativa', 'if (${1:condicion}) {\n\t${2}\n} else {\n\t${0}\n}'],
  ['while', 'Bucle con condición', 'while (${1:condicion}) {\n\t${0}\n}'],
  ['main', 'Método principal', 'public static void main(String[] args) {\n\t${0}\n}'],
  ['psvm', 'Método principal', 'public static void main(String[] args) {\n\t${0}\n}'],
  ['trycatch', 'Gestionar una excepción', 'try {\n\t${1}\n} catch (${2:Exception} ${3:e}) {\n\t${0}\n}'],
];
const snippets = templates.map(([label, detail, template]) => snippetCompletion(template, { label, detail, type: 'text', boost: 10 }));
const keywords = 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float implements import instanceof int interface long new package private protected public return short static super switch synchronized this throw throws try void volatile true false null'.split(' ');
const classes = ['String', 'Integer', 'Long', 'Double', 'Boolean', 'Scanner', 'System', 'Math', 'Arrays', 'ArrayList', 'StringBuilder'];
const methods = ['println', 'print', 'printf', 'nextInt', 'nextLong', 'nextDouble', 'nextLine', 'next', 'hasNext', 'hasNextInt', 'parseInt', 'parseLong', 'length', 'charAt', 'substring', 'equals', 'toCharArray', 'append', 'toString'];
const options = [
  ...snippets,
  ...keywords.map((label) => ({ label, type: 'keyword' })),
  ...classes.map((label) => ({ label, type: 'class' })),
  ...methods.map((label) => ({ label, type: 'method' })),
];

// Plantillas y nombres escritos en el documento; no requiere un servidor Java.
export function javaCompletions(context) {
  const node = syntaxTree(context.state).resolveInner(context.pos, -1);
  if (/(Comment|String|CharacterLiteral)/.test(node.name)) return null;
  const full = context.matchBefore(/[\w.]+/);
  const word = full?.text.startsWith('System.') ? full : context.matchBefore(/\w*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  const known = new Set(options.map((item) => item.label));
  const documentWords = new Set(context.state.doc.toString().match(/\b[A-Za-z_$][\w$]*\b/g) || []);
  const local = [...documentWords].filter((label) => !known.has(label) && label !== word.text).map((label) => ({ label, type: 'variable', detail: 'En tu código' }));
  return { from: word.from, options: [...options, ...local], validFor: /^[\w.]*$/ };
}

// Permite escribir «sout» y pulsar Tab sin esperar a que aparezca la lista.
export function expandJavaSnippet(editor) {
  const { main } = editor.state.selection;
  if (!main.empty) return false;
  const result = javaCompletions(new CompletionContext(editor.state, main.head, false));
  if (!result) return false;
  const prefix = editor.state.sliceDoc(result.from, main.head);
  const completion = snippets.find((item) => item.label === prefix);
  if (!completion) return false;
  completion.apply(editor, completion, result.from, main.head);
  return true;
}
