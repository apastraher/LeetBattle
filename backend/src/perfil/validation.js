export const editorDefaults = { fontSize: 16, tabSize: 4, lineWrapping: true, autocomplete: true, lineNumbers: true, layout: 'right', editorWidth: 52.5, rivalNotifications: true };
export function validPreferences(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const rules = {
    fontSize: (v) => Number.isInteger(v) && v >= 12 && v <= 24,
    tabSize: (v) => [2, 4, 8].includes(v),
    lineWrapping: (v) => typeof v === 'boolean',
    autocomplete: (v) => typeof v === 'boolean',
    lineNumbers: (v) => typeof v === 'boolean',
    rivalNotifications: (v) => typeof v === 'boolean',
    layout: (v) => ['left', 'right', 'stacked', 'stacked-left'].includes(v),
    editorWidth: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 30 && v <= 70,
  };
  return Object.keys(value).every((key) => Object.hasOwn(rules, key) && rules[key](value[key]));
}
