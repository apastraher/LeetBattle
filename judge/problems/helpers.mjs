export const lines = (values) => values.join('\n') + '\n';
export const counted = (values) => lines([values.length, ...values]);
export function random(seed = 7321) {
  return (max) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % max; };
}
export const testCase = (name, input, expected) => ({ name, input, expected });
