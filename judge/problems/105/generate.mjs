import { lines, random, testCase } from '../helpers.mjs';
export default function generate() {
  const rng=random(),days=['MARTES','MIERCOLES','JUEVES','VIERNES','SABADO','DOMINGO'];
  // Céntimos enteros: el oráculo no redondea una media en coma flotante.
  const weeks=[[0,0,0,0,0,0],[10,10,10,10,10,10],[100,200,300,400,500,300],[100,100,200,300,400,500],[500,400,300,200,100,100],[10,20,30,40,50,31]];
  for(let day=0;day<6;day++){const w=Array(6).fill(100);w[day]=200;weeks.push(w);const z=Array(6).fill(100);z[day]=0;weeks.push(z);}
  for(let i=0;i<120;i++)weeks.push(Array.from({length:6},()=>rng(100000)));
  const outputs=weeks.map(w=>{const hi=Math.max(...w),lo=Math.min(...w);return `${w.filter(v=>v===hi).length>1?'EMPATE':days[w.indexOf(hi)]} ${w.filter(v=>v===lo).length>1?'EMPATE':days[w.indexOf(lo)]} ${6*w[5]>w.reduce((a,b)=>a+b,0)?'SI':'NO'}`;});
  return [testCase('solo fin','-1\n',''),testCase('días, empates, igualdad de media y decimales',lines([...weeks.flat().map(n=>(n/100).toFixed(2)),'-1']),lines(outputs))];
}
