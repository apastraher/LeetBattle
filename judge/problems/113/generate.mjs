import { lines, random, testCase } from '../helpers.mjs';
// Oráculo exhaustivo: inspecciona todos los tiempos enteros, con aritmética exacta.
function solve({v,lights}) {
 const D=lights.reduce((sum,[d])=>sum+d,0),last=lights.at(-1),cycle=last[1]+last[2];
 for(let t=Math.ceil(D/v);t<=D*10;t++){
  if(!last[2]||!cycle||t%cycle!==last[1]&&t%cycle!==0)continue;
  let distance=0;
  if(lights.every(([d,red,green])=>{distance+=d;if(!green)return false;const phase=(t*distance)%((red+green)*D);return phase>=red*D||phase*100<=D;}))return String(t);
 }return 'IMPOSIBLE';
}
export default function generate() {
 const rng=random(),cases=[{v:5,lights:[[12,2,2]]},{v:4,lights:[[8,2,2],[8,2,2]]},{v:5,lights:[[10,3,0]]},{v:1,lights:[[1,11,2]]},
 {v:100,lights:[[1001,9,1],[8999,100,1]]},{v:100,lights:[[1002,9,1],[8998,100,1]]},
 {v:1,lights:[[1,10,1]]},{v:1,lights:[[1,0,5]]},{v:1,lights:[[1,0,0]]}, {v:10,lights:Array.from({length:100},()=>[1,2,3])}];
 for(let i=0;i<100;i++)cases.push({v:1+rng(15),lights:Array.from({length:1+rng(5)},()=>[1+rng(30),rng(20),rng(10)])});
 return [testCase('solo fin','0 0\n',''),testCase('cambios, tolerancia 0.01, imposibles y 100 semáforos',lines([...cases.flatMap(c=>[`${c.lights.length} ${c.v}`,c.lights.flat().join(' ')]),'0 0']),lines(cases.map(solve)))];
}
