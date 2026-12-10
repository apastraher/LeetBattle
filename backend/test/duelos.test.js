import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { processNext } from '../../judge/queue.js';
import WebSocket from 'ws';
import { attachDuelSockets } from '../src/duelos/socket.js';
import sharp from 'sharp';

if(config.production)throw new Error('No ejecutar en producción.');
const pool=new pg.Pool(config.database);
const {app,store,sessionMiddleware,allowedOrigins}=createApp({pool,sessionSecret:'secreto-duelos-test-123456789012345',origin:'http://127.0.0.1:5173'});
const agents=Array.from({length:4},()=>request.agent(app)),users=[],duels=[];
const photoVersion=randomUUID();
before(async()=>{for(const agent of agents){const alias='duel_'+randomUUID().replaceAll('-','').slice(0,12);const {body}=await agent.post('/api/auth/register').send({alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}).expect(201);users.push(body.user);}});
after(async()=>{
  try{
    await pool.query('UPDATE public.duelos SET ganador_id=NULL WHERE codigo=ANY($1)',[duels]);
    await pool.query('DELETE FROM public.envios WHERE duelo_id IN(SELECT id FROM public.duelos WHERE codigo=ANY($1))',[duels]);
    await pool.query('DELETE FROM public.participantes_duelo WHERE duelo_id IN(SELECT id FROM public.duelos WHERE codigo=ANY($1))',[duels]);
    await pool.query('DELETE FROM public.duelos WHERE codigo=ANY($1)',[duels]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId'=ANY($1)",[users.map(u=>u.id)]);
    await pool.query('DELETE FROM public.usuarios WHERE id=ANY($1::bigint[])',[users.map(u=>u.id)]);
  }finally{store.close();await pool.end();}
});
async function create(agent=agents[0]){const {body}=await agent.post('/api/duelos').send({dificultad:'facil'}).expect(201);duels.push(body.duelo.codigo);return body.duelo;}

test('salas privadas, permisos, concurrencia de entrada y comienzo simultáneo',async()=>{
  const photo=await sharp({create:{width:16,height:16,channels:3,background:'#2563EB'}}).webp().toBuffer();
  await pool.query('UPDATE public.usuarios SET foto_perfil=$2,foto_version=$3 WHERE id=$1',[users[0].id,photo,photoVersion]);
  await request(app).post('/api/duelos').send({}).expect(401);
  await agents[0].post('/api/duelos').send({dificultad:'inventada'}).expect(400);
  const duel=await create();assert.match(duel.codigo,/^[A-F0-9]{12}$/);assert.equal(duel.ejercicio_id,null);
  await agents[1].get('/api/duelos/'+duel.codigo).expect(404);
  await agents[0].post('/api/duelos/unirse').send({codigo:duel.codigo}).expect(409);
  await agents[0].post('/api/duelos').send({}).expect(409);
  const results=await Promise.all([agents[1],agents[2]].map(a=>a.post('/api/duelos/unirse').send({codigo:duel.codigo})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const joined=results.findIndex(r=>r.status===200)+1;
  const state=(await agents[0].get('/api/duelos/'+duel.codigo).expect(200)).body.duelo;
  assert.equal(state.jugadores.length,2);assert.equal(state.estado,'en_curso');assert.ok(state.inicio);
  assert.equal(state.preparacion_segundos,12);
  assert.ok(state.ejercicio.titulo);
  assert.ok(state.candidatos.some(e=>e.id===state.ejercicio_id));
  assert.equal(state.jugadores[0].rango,'bronce');assert.ok(state.jugadores[0].puesto_global>=1);
  assert.equal(state.jugadores[0].avatarUrl,`/api/clasificacion/${users[0].id}/avatar?v=${photoVersion}`);
  await request(app).get(state.jugadores[0].avatarUrl).expect('Content-Type',/image\/webp/).expect(200);
  assert.equal(state.jugadores[0].email,undefined);
  await agents[0].post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main {}'}).expect(409);
  const result=await agents[joined].post(`/api/duelos/${duel.codigo}/abandonar`).send({}).expect(200);
  assert.equal(result.body.duelo.ganador_id,users[0].id);assert.equal(result.body.duelo.motivo,'abandono');
});

test('cola compartida, privacidad y ganador por recepción del envío; los puntos se conservan',async()=>{
  const duel=await create();await agents[1].post('/api/duelos/unirse').send({codigo:duel.codigo}).expect(200);
  await pool.query("UPDATE public.duelos SET inicio=clock_timestamp()-interval '2 hours' WHERE codigo=$1",[duel.codigo]);
  const send=agent=>agent.post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main { /* privado */ }'}).expect(202);
  const first=(await send(agents[0])).body.envio.id;
  await agents[0].post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main {}'}).expect(409);
  const second=(await send(agents[1])).body.envio.id;
  // El segundo se acepta antes de que termine el primero: todavía no hay ganador.
  await pool.query("UPDATE public.envios SET veredicto='aceptado' WHERE id=$1",[second]);
  assert.equal((await agents[1].get('/api/duelos/'+duel.codigo)).body.duelo.estado,'en_curso');
  const own=(await agents[1].get('/api/duelos/'+duel.codigo)).body.duelo;
  assert.equal(own.envios.length,1);assert.equal(own.envios[0].codigo,undefined);
  assert.equal(own.actividad.length,2);
  assert.ok(own.actividad.some(e=>e.usuario_id===users[0].id&&e.veredicto==='pendiente'));
  for(const entry of own.actividad){
    assert.deepEqual(Object.keys(entry).sort(),['id','usuario_id','enviado_en','veredicto','evaluado_en'].sort());
  }
  // Ejercita la cola real con un cliente limitado al envío de esta prueba.
  const client={query:async(sql,values)=>sql.startsWith('SELECT s.id')?
    {rows:[{id:first,codigo:'class Main {}',lenguaje:'java',evaluacion_habilitada:true,tests:[{input:'',expected:''}]}]}:pool.query(sql,values)};
  await processNext(client,async()=>({verdict:'ACCEPTED',message:'Correcto'}));
  const final=(await agents[0].get('/api/duelos/'+duel.codigo)).body.duelo;
  assert.equal(final.estado,'finalizado');assert.equal(final.ganador_id,users[0].id);
  await agents[1].post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main {}'}).expect(409);
  assert.equal((await agents[0].get('/api/auth/me')).body.user.puntuacion,users[0].puntuacion);
  assert.ok(!(await agents[0].get('/api/envios?ejercicio_id='+final.ejercicio_id)).body.envios.some(e=>e.id===first));
});

test('cancelación y recuperación de una sala al volver',async()=>{
  const duel=await create();const rooms=await agents[0].get('/api/duelos').expect(200);
  assert.equal(rooms.body.salas[0].codigo,duel.codigo);
  const result=await agents[0].post(`/api/duelos/${duel.codigo}/abandonar`).send({}).expect(200);
  assert.equal(result.body.cancelado,true);
  assert.equal((await pool.query('SELECT id FROM public.duelos WHERE codigo=$1',[duel.codigo])).rows.length,0);
  await agents[0].get('/api/duelos/'+duel.codigo).expect(404);
  assert.ok(!(await agents[0].get('/api/duelos')).body.salas.some(r=>r.codigo===duel.codigo));
  await agents[1].post('/api/duelos/unirse').send({codigo:duel.codigo}).expect(404);
});

test('WebSocket exige origen, sesión y participante y se cierra al invalidar la sesión', {timeout:15000},async()=>{
  const duel=await create();
  const login=await agents[0].post('/api/auth/login').send({identifier:users[0].alias,password:'Prueba segura 123'}).expect(200);
  const cookie=login.headers['set-cookie'][0].split(';')[0];
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const close=attachDuelSockets(server,{pool,store,sessionMiddleware,allowedOrigins});
  const url=`ws://127.0.0.1:${server.address().port}/api/duelos/${duel.codigo}/events`;
  async function rejected(headers){await new Promise((resolve,reject)=>{
    const ws=new WebSocket(url,{headers,handshakeTimeout:2000});
    ws.on('open',()=>{ws.terminate();reject(new Error('No debe permitir esta conexión'));});ws.on('error',()=>resolve());
  });}
  try{
    await rejected({Origin:'http://evil.example',Cookie:cookie});
    await rejected({Origin:'http://127.0.0.1:5173'});
    const ws=new WebSocket(url,{headers:{Origin:'http://127.0.0.1:5173',Cookie:cookie}});
    ws.on('error',()=>{});
    const state=await new Promise((resolve,reject)=>{ws.once('message',data=>resolve(JSON.parse(data)));ws.once('error',reject);});
    assert.equal(state.duelo.codigo,duel.codigo);assert.equal(state.duelo.ejercicio_id,null);
    const closed=new Promise(resolve=>ws.once('close',resolve));
    await agents[0].post('/api/auth/logout').send({}).expect(200);
    assert.equal(await closed,1008);
  }finally{close();await new Promise(resolve=>server.close(resolve));}
});
