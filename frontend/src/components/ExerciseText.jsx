// Solo se interpretan los párrafos, `literales` y *variables* de la guía.
// React muestra el resto como texto; el contenido nunca se interpreta como HTML.
function inlineText(text) {
  return text.split(/(`[^`\n]+`|\*[^*\n]+\*)/g).map((part, index) => {
    if (/^`[^`\n]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>;
    if (/^\*[^*\n]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export default function ExerciseText({ children, className = '' }) {
  return <div className={`exercise-text ${className}`}>
    {children.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{inlineText(paragraph)}</p>)}
  </div>;
}
