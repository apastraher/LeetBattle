import { lines, testCase } from '../helpers.mjs';
function solve([e,r,n]) {
 e=BigInt(e);r=BigInt(r);n=BigInt(n);
 if(n>=e&&r>=e)return 'RUINA';
 let total=n,wrappers=n;
 // Canje por tandas, distinto de la fórmula cerrada de la referencia Java.
 while(wrappers>=e){const batches=wrappers/e;total+=batches*r;wrappers=wrappers%e+batches*r;
  // Para la reducción de un envoltorio por canje, resuelve el tramo lineal.
  if(e-r===1n&&wrappers>=e){const k=wrappers-e+1n;total+=k*r;wrappers-=k;}}
 return `${total} ${wrappers}`;
}
export default function generate() {
 const cases=[];for(let e=1;e<=10;e++)for(let r=0;r<=12;r++)for(const n of [0,e-1,e,e+1,30])cases.push([e,r,n]);
 cases.push([1000000000,999999999,1000000000],[999999999,999999998,1000000000],[500000000,499999999,1000000000],[3,1,1000000000],[1,0,1000000000],[1000000000,1000000000,999999999]);
 return [testCase('solo fin','0 0 0\n',''),testCase('sin compra, canjes, ruina, cero regalos y enteros de 64 bits',lines([...cases.map(c=>c.join(' ')),'0 0 0']),lines(cases.map(solve)))];
}
