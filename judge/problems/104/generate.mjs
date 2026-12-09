import { lines, random, testCase } from '../helpers.mjs';
function weight(node) { return typeof node === 'number' ? node : weight(node[0]) + weight(node[2]); }
function balanced(node) { return typeof node === 'number' || weight(node[0]) * node[1] === weight(node[2]) * node[3] && balanced(node[0]) && balanced(node[2]); }
function serialize([left, dl, right, dr]) {
  return [ `${typeof left === 'number' ? left : 0} ${dl} ${typeof right === 'number' ? right : 0} ${dr}`,
    ...(typeof left === 'number' ? [] : serialize(left)), ...(typeof right === 'number' ? [] : serialize(right)) ];
}
export default function generate() {
  const rng = random();
  const trees = [[1,1,1,1], [1,2,1,1], [[1,1,2,1],1,3,1], [4,1,[2,1,2,1],1],
    [[2,3,3,2],1,[1,4,4,1],1], [100000,100000,100000,100000]];
  function tree(depth) { if (!depth || rng(3)===0) return 1+rng(100); const l=tree(depth-1),r=tree(depth-1);return [l,weight(r),r,weight(l)+(rng(4)===0?1:0)]; }
  for(let i=0;i<80;i++) { const l=tree(4),r=tree(4);trees.push([l,weight(r),r,weight(l)]); }
  return [testCase('solo fin', '0 0 0 0\n', ''), testCase('submóviles, lectura completa, productos grandes', lines([...trees.flatMap(serialize),'0 0 0 0']), lines(trees.map(t=>balanced(t)?'SI':'NO')))];
}
