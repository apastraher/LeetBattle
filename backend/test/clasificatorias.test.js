import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { settle, recoverDuelService } from '../src/duelos/service.js';
import { victoryPoints } from '../src/duelos/rating.js';
import { temporaryDatabase } from '../../tests/helpers/database.mjs';

if(config.production)throw new Error('No ejecutar en producción.');
const database=temporaryDatabase(),{pool}=database;
const {app,store}=createApp({pool,sessionSecret:'clasificatorias-test-123456789012345',origin:'http://127.0.0.1:5173',duelLimit:1000});
const agents=Array.from({length:4},()=>request.agent(app)),users=[];
before(async()=>{
  await database.prepare();
  for(const agent of agents){const alias='rated_'+randomUUID().replaceAll('-','').slice(0,12);
    const {body}=await agent.post('/api/auth/register').send({alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}).expect(201);
    users.push(body.user);}
});
after(async()=>{store.close();await database.close();});
async function score(index,value){await pool.query('UPDATE public.usuarios SET puntuacion=$2 WHERE id=$1',[users[index].id,value]);}
async function points(index){return (await agents[index].get('/api/auth/me').expect(200)).body.user.puntuacion;}
async function search(index){return (await agents[index].post('/api/duelos/clasificatoria/buscar').send({}).expect(200)).body;}
async function poll(index,ticket){return (await agents[index].post('/api/duelos/clasificatoria/presencia').send({ticket}).expect(200)).body;}
async function match(a=0,b=1){
  await score(a,1000);await score(b,1000);
  const first=await search(a);assert.equal(first.buscando,true);
  const next=await search(b);assert.ok(next.codigo);
  assert.equal((await poll(a,first.ticket)).codigo,next.codigo);
  return (await agents[a].get('/api/duelos/'+next.codigo).expect(200)).body.duelo;
}
async function age(userId,seconds){await pool.query("UPDATE public.participantes_duelo SET ultima_presencia=clock_timestamp()-$2*interval '1 second' WHERE usuario_id=$1",[userId,seconds]);}

test('puntos base y diferencias de nivel; recompensa reducida y suelo cero',async()=>{
  assert.equal(victoryPoints(2000,2000),25);
  assert.equal(victoryPoints(2000,4000),45);
  assert.equal(victoryPoints(4000,2000),5);
  assert.ok(victoryPoints(2000,2500)>25);
  assert.ok(victoryPoints(2500,2000)<25);
});

test('cola única, cancelación idempotente y ausencia de salas casuales mientras busca',async()=>{
  const entry=await search(0);assert.equal(entry.margen,250);
  assert.equal((await search(0)).ticket,entry.ticket);
  await agents[0].post('/api/duelos').send({}).expect(409);
  assert.equal((await agents[0].get('/api/duelos')).body.clasificatoria.ticket,entry.ticket);
  await agents[0].post('/api/duelos/clasificatoria/cancelar').send({ticket:entry.ticket}).expect(200);
  assert.equal((await poll(0,entry.ticket)).buscando,false);
  assert.equal((await pool.query('SELECT * FROM public.cola_clasificatoria WHERE usuario_id=$1',[users[0].id])).rows.length,0);
  assert.equal(await points(0),1000);
});

test('emparejamiento concurrente: dos partidas, cuatro usuarios distintos y códigos privados',async()=>{
  await Promise.all(users.map((_,i)=>score(i,1000)));
  const results=await Promise.all(agents.map((_,i)=>search(i)));
  const states=await Promise.all(results.map((entry,i)=>entry.codigo?entry:poll(i,entry.ticket)));
  const matched=new Set(states.map(s=>s.codigo));assert.equal(matched.size,2);assert.ok(!matched.has(undefined));
  for(const code of matched){
    const {rows:players}=await pool.query('SELECT usuario_id FROM public.participantes_duelo p JOIN public.duelos d ON d.id=p.duelo_id WHERE d.codigo=$1',[code]);
    assert.equal(players.length,2);
    const own=users.findIndex(u=>u.id===players[0].usuario_id),outsider=users.findIndex(u=>!players.some(p=>p.usuario_id===u.id));
    await agents[outsider].get('/api/duelos/'+code).expect(404);
    // Incluso quien conoce el código no puede entrar por invitación.
    const foreignCode=states[outsider].codigo;
    await agents[outsider].post(`/api/duelos/${foreignCode}/abandonar`).send({}).expect(200);
    await agents[outsider].post('/api/duelos/unirse').send({codigo:code}).expect(403);
    await agents[own].post(`/api/duelos/${code}/abandonar`).send({}).expect(200);
  }
});

test('dos únicos jugadores plata y diamante se encuentran tras 20 segundos aunque solo uno haya esperado',async()=>{
  await score(0,2000);await score(1,6500);
  const one=await search(0),two=await search(1);assert.equal(two.buscando,true);
  await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '18 seconds' WHERE usuario_id=$1",[users[0].id]);
  const waiting=await poll(0,one.ticket);assert.equal(waiting.buscando,true);assert.equal(waiting.ampliada,false);
  await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '21 seconds' WHERE usuario_id=$1",[users[0].id]);
  // El navegador que renueva es el recién llegado, no quien cumplió los 20 segundos.
  const matched=await poll(1,two.ticket);assert.ok(matched.codigo);
  await agents[0].post(`/api/duelos/${matched.codigo}/abandonar`).send({}).expect(200);
  assert.equal((await poll(0,one.ticket)).codigo,matched.codigo);
  assert.equal(await points(1),6500+victoryPoints(6500,2000));
  assert.equal(await points(0),2000-victoryPoints(6500,2000));
});

test('la búsqueda ampliada no tiene un tope de puntos y admite al rival recién llegado',async()=>{
  await score(0,1000);await score(1,15000);
  const one=await search(0);
  await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '21 seconds' WHERE usuario_id=$1",[users[0].id]);
  const waiting=await poll(0,one.ticket);
  assert.equal(waiting.buscando,true);assert.equal(waiting.ampliada,true);assert.equal(waiting.ampliar_tras,20);
  const matched=await search(1);assert.ok(matched.codigo);
  assert.equal((await poll(0,one.ticket)).codigo,matched.codigo);
  await agents[1].post(`/api/duelos/${matched.codigo}/abandonar`).send({}).expect(200);
});

test('al ampliar la búsqueda se elige el rival disponible más cercano',async()=>{
  await score(0,1500);await score(1,6500);await score(2,3000);
  const one=await search(0);await search(1);await search(2);
  await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '21 seconds' WHERE usuario_id=$1",[users[0].id]);
  const matched=await poll(0,one.ticket);assert.ok(matched.codigo);
  const {body}=await agents[0].get('/api/duelos/'+matched.codigo).expect(200);
  assert.deepEqual(new Set(body.duelo.jugadores.map(p=>p.id)),new Set([users[0].id,users[2].id]));
  await agents[0].post(`/api/duelos/${matched.codigo}/abandonar`).send({}).expect(200);
  await agents[1].post('/api/duelos/clasificatoria/cancelar').send({}).expect(200);
});

test('se prefiere un rival del mismo nivel aunque otro lejano ya lleve 20 segundos',async()=>{
  await score(0,10000);await score(1,1500);await score(2,1510);
  await search(0);await search(1);
  await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '21 seconds' WHERE usuario_id=$1",[users[0].id]);
  const matched=await search(2);assert.ok(matched.codigo);
  const {body}=await agents[2].get('/api/duelos/'+matched.codigo).expect(200);
  assert.deepEqual(new Set(body.duelo.jugadores.map(p=>p.id)),new Set([users[1].id,users[2].id]));
  await agents[2].post(`/api/duelos/${matched.codigo}/abandonar`).send({}).expect(200);
  await agents[0].post('/api/duelos/clasificatoria/cancelar').send({}).expect(200);
});

test('primer aceptado por recepción y puntuación aplicada una sola vez con cierres simultáneos',async()=>{
  const duel=await match();
  await pool.query("UPDATE public.duelos SET inicio=clock_timestamp()-interval '1 minute' WHERE id=$1",[duel.id]);
  const first=(await agents[0].post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main {}'}).expect(202)).body.envio.id;
  const second=(await agents[1].post(`/api/duelos/${duel.codigo}/envios`).send({lenguaje:'java',codigo:'class Main {}'}).expect(202)).body.envio.id;
  await pool.query("UPDATE public.envios SET veredicto='aceptado' WHERE id=$1",[second]);
  await settle(pool);assert.equal(await points(1),1000);
  await pool.query("UPDATE public.envios SET veredicto='aceptado' WHERE id=$1",[first]);
  await Promise.all(Array.from({length:6},()=>settle(pool)));
  assert.equal(await points(0),1025);assert.equal(await points(1),975);
  const {body}=await agents[0].get('/api/duelos/'+duel.codigo).expect(200);
  assert.equal(body.duelo.ganador_id,users[0].id);assert.ok(body.duelo.puntuado_en);
  assert.equal(body.duelo.jugadores.find(p=>p.id===users[0].id).puntos_despues,1025);
  await agents[1].post(`/api/duelos/${duel.codigo}/abandonar`).send({}).expect(200);
  assert.equal(await points(0),1025);
});

test('recarga dentro del plazo y desconexión: premio reducido y penalización adicional',async()=>{
  const duel=await match();
  await age(users[1].id,40);
  await agents[1].post(`/api/duelos/${duel.codigo}/presencia`).send({}).expect(200);
  assert.equal(await points(1),1000);
  await age(users[1].id,61);await settle(pool);
  const final=(await agents[0].get('/api/duelos/'+duel.codigo)).body.duelo;
  assert.equal(final.motivo,'desconexion');assert.equal(final.ganador_id,users[0].id);
  assert.equal(await points(0),1006);assert.equal(await points(1),965);
  await settle(pool);assert.equal(await points(0),1006);
});

test('doble desconexión: no hay ganador ni recompensa; nunca hay puntuación negativa',async()=>{
  const duel=await match();
  await pool.query('UPDATE public.usuarios SET puntuacion=3 WHERE id=ANY($1::bigint[])',[[users[0].id,users[1].id]]);
  await pool.query('UPDATE public.participantes_duelo SET puntos_antes=3 WHERE duelo_id=$1',[duel.id]);
  await age(users[0].id,61);await age(users[1].id,61);await settle(pool);
  const final=(await agents[0].get('/api/duelos/'+duel.codigo)).body.duelo;
  assert.equal(final.motivo,'doble_desconexion');assert.equal(final.ganador_id,null);
  const history = (await agents[0].get('/api/duelos/historial?resultado=sin_ganador').expect(200)).body;
  assert.equal(history.partidas[0].codigo, duel.codigo);
  assert.equal(history.partidas[0].puntos, -3);
  assert.equal(await points(0),0);assert.equal(await points(1),0);
});

test('salas casuales: una desconexión no produce derrota ni modifica los puntos',async()=>{
  await score(0,2000);await score(1,3000);
  const {body}=await agents[0].post('/api/duelos').send({}).expect(201);const duel=body.duelo;
  await agents[1].post('/api/duelos/unirse').send({codigo:duel.codigo}).expect(200);
  await age(users[1].id,600);await settle(pool);
  assert.equal((await agents[0].get('/api/duelos/'+duel.codigo)).body.duelo.estado,'en_curso');
  await agents[1].post(`/api/duelos/${duel.codigo}/abandonar`).send({}).expect(200);
  assert.equal(await points(0),2000);assert.equal(await points(1),3000);
});

test('búsqueda sin presencia caduca y un latido antiguo no vuelve a encolarla',async()=>{
  const entry=await search(0);
  await pool.query("UPDATE public.cola_clasificatoria SET ultima_presencia=clock_timestamp()-interval '46 seconds' WHERE usuario_id=$1",[users[0].id]);
  assert.equal((await poll(0,entry.ticket)).buscando,false);
  const next=await search(0);assert.notEqual(next.ticket,entry.ticket);
  assert.equal((await poll(0,entry.ticket)).buscando,false);
  const oldCancellation=await agents[0].post('/api/duelos/clasificatoria/cancelar').send({ticket:entry.ticket}).expect(200);
  assert.equal(oldCancellation.body.ticket,next.ticket);
  await agents[0].post('/api/duelos/clasificatoria/cancelar').send({}).expect(200);
});

test('reinicio de la API concede un nuevo plazo y cancela las búsquedas antiguas',async()=>{
  const duel=await match();await search(2);
  await age(users[0].id,120);await age(users[1].id,120);
  await recoverDuelService(pool);await settle(pool);
  assert.equal((await agents[0].get('/api/duelos/'+duel.codigo)).body.duelo.estado,'en_curso');
  assert.equal((await pool.query('SELECT * FROM public.cola_clasificatoria WHERE usuario_id=$1',[users[2].id])).rows.length,0);
  await agents[0].post(`/api/duelos/${duel.codigo}/abandonar`).send({}).expect(200);
});

test('historial privado con filtros, puntos reales, rango de partida y revancha solo casual', async () => {
  const path = '/api/duelos/historial';
  await request(app).get(path).expect(401);
  for (const filter of ['pagina=0', 'pagina=1.5', 'modalidad=libre', 'resultado=empate', 'resultado[]=victoria']) {
    await agents[0].get(path + '?' + filter).expect(400);
  }
  const ranked = await match();
  const url = '/api/duelos/' + ranked.codigo;
  await agents[1].post(url + '/abandonar').send({}).expect(200);
  await agents[0].post(url + '/revancha').send({}).expect(409);
  await score(1, 8500);
  const win = (await agents[0].get(path + '?modalidad=clasificatoria&resultado=victoria').expect(200)).body.partidas[0];
  assert.equal(win.codigo, ranked.codigo);
  assert.equal(win.puntos, 25);
  assert.equal(win.rival.rango, 'bronce');
  assert.equal(win.rival.alias, users[1].alias);
  assert.equal(win.titulo, ranked.ejercicio.titulo);
  assert.equal(win.duracion, 0);
  assert.doesNotMatch(JSON.stringify(win), /email|password|biografia|version_seguridad/);
  const loss = (await agents[1].get(path + '?resultado=derrota').expect(200)).body.partidas[0];
  assert.equal(loss.puntos, -25);
  assert.ok(!(await agents[2].get(path)).body.partidas.some(row => row.codigo === ranked.codigo));

  const room = (await agents[0].post('/api/duelos').send({ dificultad: 'media' }).expect(201)).body.duelo;
  const casual = '/api/duelos/' + room.codigo;
  const start = () => agents[0].post(casual + '/revancha').send({});
  await agents[1].post('/api/duelos/unirse').send({ codigo: room.codigo }).expect(200);
  await start().expect(409);
  await agents[1].post(casual + '/abandonar').send({}).expect(200);
  const game = (await agents[0].get(path + '?modalidad=casual&resultado=victoria')).body.partidas[0];
  assert.equal(game.codigo, room.codigo);
  assert.equal(game.puntos, null);
  await agents[2].post(casual + '/revancha').send({}).expect(404);
  const invite = (await start().expect(201)).body.invitacion;
  await start().expect(409);
  assert.equal((await agents[1].get('/api/duelos/revanchas')).body.revanchas[0].origen, room.codigo);
  assert.equal((await agents[2].get('/api/duelos/revanchas')).body.revanchas.length, 0);
  const response = await agents[1].post(`/api/duelos/invitaciones/${invite.id}/aceptar`).send({}).expect(200);
  const next = '/api/duelos/' + response.body.invitacion.codigo;
  const replay = (await agents[0].get(next).expect(200)).body.duelo;
  assert.equal(replay.ejercicio.dificultad, 'media');
  assert.notEqual(replay.ejercicio_id, game.ejercicio_id);
  assert.equal(replay.modalidad, 'casual');
  await agents[0].post(next + '/abandonar').send({}).expect(200);
  assert.equal((await agents[1].get('/api/duelos/revanchas')).body.revanchas.length, 0);
});

test('el historial pagina después de filtrar y desempata por identificador', async () => {
  await pool.query(`WITH partidas AS (
    INSERT INTO public.duelos (codigo, ejercicio_id, estado, inicio, fin)
    SELECT lpad(upper(to_hex(n)), 12, '0'), (SELECT min(id) FROM public.ejercicios),
      'finalizado', now() - interval '90 seconds', now()
    FROM generate_series(1, 11) n RETURNING id
  )
  INSERT INTO public.participantes_duelo (duelo_id, usuario_id, puesto, puntos_antes, puntos_despues)
  SELECT id, jugador, puesto, 1000, 1000 FROM partidas
  CROSS JOIN (VALUES ($1::bigint, 1), ($2::bigint, 2)) AS jugadores(jugador, puesto)`, [users[2].id, users[3].id]);
  const path = '/api/duelos/historial?modalidad=casual&pagina=';
  const first = (await agents[2].get(path + '1').expect(200)).body;
  const second = (await agents[2].get(path + '2').expect(200)).body;
  assert.ok(first.hayMas);
  assert.equal(first.partidas.length, 10);
  assert.equal(second.hayMas, false);
  assert.equal(second.partidas.length, 1);
  assert.equal(first.partidas[0].duracion, 90);
  assert.equal(new Set([...first.partidas, ...second.partidas].map(game => game.codigo)).size, 11);
});

test('cancelar avisa, rechazar impide reenvíos y dos revanchas simultáneas solo crean una sala', async () => {
  async function game(index) {
    const { codigo } = (await agents[index].post('/api/duelos').send({}).expect(201)).body.duelo;
    await agents[0].post('/api/duelos/unirse').send({ codigo }).expect(200);
    await agents[0].post(`/api/duelos/${codigo}/abandonar`).send({}).expect(200);
    return codigo;
  }
  const offer = (index, code) => agents[index].post(`/api/duelos/${code}/revancha`).send({});
  const reply = (index, id, action) => agents[index].post(`/api/duelos/invitaciones/${id}/${action}`).send({});
  const list = async (index, query = '') => (await agents[index].get('/api/duelos/revanchas' + query).expect(200)).body.revanchas;
  const code = await game(1);
  const first = (await offer(1, code).expect(201)).body.invitacion;
  await reply(1, first.id, 'cancelar').expect(200);
  assert.equal((await list(0)).find(i => i.id === first.id).estado, 'cancelada');
  const second = (await offer(1, code).expect(201)).body.invitacion;
  await reply(0, second.id, 'rechazar').expect(200);
  await pool.query("UPDATE public.invitaciones_duelo SET resuelta_en = now() - interval '1 minute' WHERE duelo_origen_id = (SELECT id FROM public.duelos WHERE codigo = $1)", [code]);
  assert.equal((await list(1, '?origen=' + code)).find(i => i.id === second.id).estado, 'rechazada');
  for (const index of [0, 1]) await offer(index, code).expect(409);

  const one = await game(1), two = await game(2);
  await Promise.all([offer(1, one).expect(201), offer(2, two).expect(201)]);
  const pending = (await list(0)).filter(i => i.estado === 'pendiente');
  assert.equal(pending.length, 2);
  const replies = await Promise.all(pending.map(i => reply(0, i.id, 'aceptar')));
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 409]);
  const closed = (await list(0)).find(i => i.cierre_automatico);
  assert.equal(closed.estado, 'cancelada');
  const other = users.findIndex(user => user.id === closed.emisor_id);
  assert.ok((await list(other)).some(i => i.id === closed.id && i.cierre_automatico));
  const active = (await list(0)).filter(i => i.codigo);
  assert.equal(active.length, 1);
  await agents[0].post(`/api/duelos/${active[0].codigo}/abandonar`).send({}).expect(200);
  await reply(0, closed.id, 'aceptar').expect(409);
});
