import { counted, lines, random, testCase } from '../helpers.mjs';
const signature=n=>[...String(n)].sort().join('');
function solve(n){const size=String(n).length;if(size%2)return 'NO';const low=10**(size/2-1),high=10**(size/2),sig=signature(n);
 for(let a=low;a*a<=n&&a<high;a++){if(n%a)continue;const b=n/a;if(b>=high||a%10===0&&b%10===0)continue;if(signature(String(a)+b)===sig)return 'SI';}return 'NO';}
export default function generate(){const rng=random();const values=[0,1,10,99,126,1260,1395,1530,2187,6880,102510,125460,126000,536539,10000000,99999999,999999999];
 for(let n=1000;n<=9999;n++)values.push(n);
 for(let i=0;i<150;i++){values.push(100000+rng(900000),10000000+rng(90000000));}
 return [testCase('sin casos','0\n',''),testCase('cuatro cifras exhaustivas, colmillos y ceros',counted(values),lines(values.map(solve)))];}
