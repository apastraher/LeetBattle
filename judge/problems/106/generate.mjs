import { lines, random, testCase } from '../helpers.mjs';
const countries={'0':'EEUU','380':'Bulgaria','50':'Inglaterra','539':'Irlanda','560':'Portugal','70':'Noruega','759':'Venezuela','850':'Cuba','890':'India'};
function check(body) { let sum=0;for(let i=body.length-1,weight=3;i>=0;i--,weight=4-weight)sum+=Number(body[i])*weight;return (10-sum%10)%10; }
function solve(code) { const size=code.length<=8?8:13,full=code.padStart(size,'0');if(check(full.slice(0,-1))!==Number(full.at(-1)))return 'NO';return size===8?'SI':`SI ${Object.entries(countries).find(([p])=>full.startsWith(p))?.[1]||'Desconocido'}`; }
export default function generate() {
 const rng=random(),codes=['00','1','123','12345670','12345671','000000000','9999999999999'];
 for(const p of [...Object.keys(countries),'123','381','540']){const body=(p+'123456789012').slice(0,12);const digit=check(body);codes.push(body+digit,body+((digit+1)%10));}
 for(let length=1;length<=13;length++)for(let i=0;i<12;i++){let body=Array.from({length:length-1},()=>rng(10)).join('');let c=body+check(body);if(c==='0')c='1';codes.push(c);}
 return [testCase('solo fin','0\n',''),testCase('longitudes, ceros, control y todos los países',lines([...codes,'0']),lines(codes.map(solve)))];
}
