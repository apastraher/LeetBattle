import { lines, testCase } from '../helpers.mjs';
export default function generate() {
 // Orden de Madelung generado por n+l, en lugar de copiar la tabla del solucionador Java.
 const orbitals=[];for(let n=1;n<=7;n++)for(let l=0;l<=Math.min(3,n-1);l++)orbitals.push({n,l});
 orbitals.sort((a,b)=>a.n+a.l-b.n-b.l||a.n-b.n);
 const outputs=Array.from({length:119},(_,z)=>{if(!z)return '1s0';const result=[];for(const {n,l} of orbitals){if(!z)break;const k=Math.min(z,2*(2*l+1));z-=k;result.push(`${n}${'spdf'[l]}${k}`);}return result.join(' ');});
 return [testCase('solo fin','Exit\n',''),testCase('todos los números atómicos 0–118',lines([...outputs.flatMap((_,z)=>['Elemento'+String.fromCharCode(65+z%26),z]),'Exit']),lines(outputs))];
}
