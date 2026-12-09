import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadBatteries, migrationSQL, problemsDirectory, latestMigration } from '../../scripts/generar-pruebas.mjs';
import { judge, normalizeOutput } from '../judge.mjs';

const batteries = await loadBatteries();
test('baterías reproducibles y migración coherente', async () => {
  assert.equal(await readFile(await latestMigration(),'utf8'),migrationSQL(batteries));
});

test('las referencias Java superan los casos privados y los ejemplos publicados', {timeout:Math.max(300000,batteries.length*120000)}, async t => {
  // Solo código de confianza del repositorio. Los envíos siguen ejecutándose en Docker.
  const directory=await mkdtemp(join(tmpdir(),'leetbattle-reference-'));
  const selected=process.env.CATALOG_PROBLEM ? batteries.filter(b=>b.id===process.env.CATALOG_PROBLEM) : batteries;
  assert.ok(selected.length,'No existe el problema solicitado');
  try {
    for(const battery of selected) await t.test(`ejercicio ${battery.id}`,async()=>{
      const source=await readFile(join(problemsDirectory,battery.id,'Main.java'),'utf8');
      await writeFile(join(directory,'Main.java'),source);
      if(!process.env.CATALOG_DOCKER){
        const compile=spawnSync('javac',['-encoding','UTF-8','Main.java'],{cwd:directory,encoding:'utf8',timeout:30000,windowsHide:true});
        assert.equal(compile.status,0,compile.stderr||compile.error?.message);
      }
      const examples=JSON.parse(await readFile(join(problemsDirectory,battery.id,'examples.json'),'utf8'));
      assert.ok(examples.length,'Falta ejemplo público');
      const tests=[...battery.tests,...examples.map(c=>({...c,name:'ejemplo público'}))];
      if(process.env.CATALOG_DOCKER){
        assert.equal((await judge(source,{tests})).verdict,'ACCEPTED');
        let wrong=source;
        const changes=JSON.parse(await readFile(join(problemsDirectory,battery.id,'mutation.json'),'utf8'));
        for(const [from,to] of changes){assert.ok(wrong.includes(from));wrong=wrong.replace(from,to);}
        assert.equal((await judge(wrong,{tests})).verdict,'WRONG_ANSWER');
      }else for(const c of tests){
        const run=spawnSync('java',['-Xmx128m','-cp',directory,'Main'],{input:c.input,encoding:'utf8',timeout:15000,maxBuffer:1024*1024,windowsHide:true});
        assert.equal(run.status,0,`${c.name}: ${run.stderr||run.error?.message}`);
        assert.equal(normalizeOutput(run.stdout),normalizeOutput(c.expected),c.name);
      }
      if(!process.env.CATALOG_DOCKER){
        let wrong=source;
        for(const [from,to] of JSON.parse(await readFile(join(problemsDirectory,battery.id,'mutation.json'),'utf8'))){assert.ok(wrong.includes(from));wrong=wrong.replace(from,to);}
        await writeFile(join(directory,'Main.java'),wrong);
        const compile=spawnSync('javac',['-encoding','UTF-8','Main.java'],{cwd:directory,encoding:'utf8',timeout:30000,windowsHide:true});
        assert.equal(compile.status,0,compile.stderr);
        let rejected=false;
        for(const c of battery.tests){
          const run=spawnSync('java',['-Xmx128m','-cp',directory,'Main'],{input:c.input,encoding:'utf8',timeout:15000,maxBuffer:1024*1024,windowsHide:true});
          if(run.status===0&&normalizeOutput(run.stdout)!==normalizeOutput(c.expected))rejected=true;
        }
        assert.ok(rejected,'La batería debe rechazar el error habitual');
      }
    });
  } finally { await rm(directory,{recursive:true,force:true}); }
});
