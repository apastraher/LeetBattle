import { counted, lines, testCase } from '../helpers.mjs';
function solve(n) {
  let count = 0;
  if (new Set(String(n).padStart(4, '0')).size === 1) return 8;
  while (n !== 6174) {
    const digits = [...String(n).padStart(4, '0')].sort();
    n = Number([...digits].reverse().join('')) - Number(digits.join('')); count++;
  }
  return count;
}
export default function generate() {
  const values = Array.from({ length: 10000 }, (_, n) => n);
  return [testCase('sin casos', '0\n', ''), testCase('dominio completo 0000–9999', counted(values), lines(values.map(solve)))];
}
