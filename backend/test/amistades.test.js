import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { temporaryDatabase } from '../../tests/helpers/database.mjs';

const database = temporaryDatabase(), { pool } = database;
const { app, store } = createApp({ pool, sessionSecret: 'amistades-test-1234567890123456789', origin: 'http://127.0.0.1:5173', friendshipLimit: 1000, duelLimit: 1000 });
const agents = Array.from({ length: 3 }, () => request.agent(app)), users = [];
before(async () => {
  await database.prepare();
  for (const agent of agents) {
    const alias = 'friend_' + randomUUID().replaceAll('-', '').slice(0, 10);
    const { body } = await agent.post('/api/auth/register').send({ alias, email: `${alias}@example.test`, password: 'Prueba segura 123', confirmPassword: 'Prueba segura 123' }).expect(201);
    users.push(body.user);
  }
});
beforeEach(async () => { await pool.query('DELETE FROM public.reportes_chat'); await pool.query('DELETE FROM public.amistades'); });
after(async () => { store.close(); await database.close(); });
async function invite(from = 0, to = 1) {
  return (await agents[from].post('/api/amistades').send({ usuarioId: users[to].id }).expect(201)).body.amistadId;
}
async function connect(from = 0, to = 1) {
  const id = await invite(from, to);
  await agents[to].post(`/api/amistades/${id}/aceptar`).send({}).expect(200);
  return id;
}
async function send(id, from = 0, contenido = 'Hola', claveCliente = randomUUID()) {
  return (await agents[from].post(`/api/amistades/${id}/mensajes`).send({ contenido, claveCliente }).expect(201)).body.mensaje;
}

test('sesión, origen y validación de búsquedas e identificadores', async () => {
  await request(app).get('/api/amistades').expect(401);
  await request(app).post('/api/amistades').send({ usuarioId: users[1].id }).expect(401);
  await agents[0].post('/api/amistades').set('Origin', 'https://otro.example').send({ usuarioId: users[1].id }).expect(403);
  for (const usuarioId of [users[0].id, 1, '-1', '999999999999999999999', '1e2']) {
    await agents[0].post('/api/amistades').send({ usuarioId }).expect(400);
  }
  await agents[0].post('/api/amistades').send({ usuarioId: '9223372036854775807' }).expect(404);
  for (const query of ['q=a', 'q[]=abc', `q=${'a'.repeat(65)}`, 'q=%00aa']) await agents[0].get(`/api/amistades/usuarios?${query}`).expect(400);
  const { body } = await agents[0].get(`/api/amistades/usuarios?q=${users[1].alias.toUpperCase()}`).expect(200);
  assert.equal(body.usuarios[0].id, users[1].id);
  assert.doesNotMatch(JSON.stringify(body), /email|password|biografia|version_seguridad/);
  const self = await agents[0].get(`/api/amistades/usuarios?q=${users[0].alias}`).expect(200);
  assert.equal(self.body.usuarios.length, 0);
});

test('solicitudes enviadas y recibidas, permisos, aceptación, rechazo y cancelación', async () => {
  const id = await invite();
  const sent = await agents[0].get('/api/amistades').expect(200);
  const received = await agents[1].get('/api/amistades').expect(200);
  assert.equal(sent.body.amistades[0].enviada, true);
  assert.equal(received.body.amistades[0].enviada, false);
  assert.equal((await agents[1].get('/api/amistades/resumen')).body.solicitudes, 1);
  await agents[0].post(`/api/amistades/${id}/aceptar`).send({}).expect(403);
  await agents[2].post(`/api/amistades/${id}/aceptar`).send({}).expect(404);
  await agents[2].delete(`/api/amistades/${id}`).send({}).expect(404);
  await agents[0].get(`/api/amistades/${id}/mensajes`).expect(403);
  await agents[0].post(`/api/amistades/${id}/mensajes`).send({ contenido: 'No permitido', claveCliente: randomUUID() }).expect(403);
  await agents[1].post(`/api/amistades/${id}/aceptar`).send({}).expect(200);
  await agents[1].post(`/api/amistades/${id}/aceptar`).send({}).expect(200);
  assert.equal((await agents[0].get('/api/amistades')).body.amistades[0].estado, 'aceptada');
  assert.equal((await agents[1].get('/api/amistades/resumen')).body.solicitudes, 0);
  await agents[0].delete(`/api/amistades/${id}`).send({}).expect(200);
  const rejected = await invite();
  await agents[1].delete(`/api/amistades/${rejected}`).send({}).expect(200);
  const cancelled = await invite();
  await agents[0].delete(`/api/amistades/${cancelled}`).send({}).expect(200);
  assert.equal((await agents[1].get('/api/amistades')).body.amistades.length, 0);
});

test('solicitudes cruzadas simultáneas conservan una sola relación', async () => {
  const responses = await Promise.all([
    agents[0].post('/api/amistades').send({ usuarioId: users[1].id }),
    agents[1].post('/api/amistades').send({ usuarioId: users[0].id }),
  ]);
  assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
  assert.equal((await pool.query('SELECT count(*)::integer AS total FROM public.amistades')).rows[0].total, 1);
});

test('chat privado, validación de texto y reintentos concurrentes sin duplicados', async () => {
  const id = await connect();
  const key = randomUUID(), content = '<script>alert("texto")</script>\nHola, ñ 🙂';
  const messages = await Promise.all([send(id, 0, content, key), send(id, 0, content, key)]);
  assert.equal(messages[0].id, messages[1].id);
  assert.equal(messages[0].contenido, content);
  await send(id, 1, 'Respuesta');
  const { body } = await agents[1].get(`/api/amistades/${id}/mensajes`).expect(200);
  assert.equal(body.mensajes.length, 2);
  assert.equal(body.mensajes[0].emisor_id, users[0].id);
  assert.doesNotMatch(JSON.stringify(body), /email|password/);
  await agents[2].get(`/api/amistades/${id}/mensajes`).expect(404);
  await agents[2].post(`/api/amistades/${id}/mensajes`).send({ contenido: 'Intruso', claveCliente: randomUUID() }).expect(404);
  for (const contenido of ['', '   ', 'x'.repeat(2001), '\0']) await agents[0].post(`/api/amistades/${id}/mensajes`).send({ contenido, claveCliente: randomUUID() }).expect(400);
  await agents[0].post(`/api/amistades/${id}/mensajes`).send({ contenido: 'Hola', claveCliente: 'invalida' }).expect(400);
  const summary = await agents[1].get('/api/amistades/resumen').expect(200);
  assert.equal(summary.body.mensajes, 1);
});

test('historial paginado, actualización incremental y lecturas acotadas a la conversación', async () => {
  const id = await connect();
  await pool.query(`INSERT INTO public.mensajes_amigos (amistad_id, emisor_id, contenido, clave_cliente)
    SELECT $1, $2, 'Mensaje ' || n, gen_random_uuid() FROM generate_series(1, 125) n`, [id, users[0].id]);
  const recent = (await agents[1].get(`/api/amistades/${id}/mensajes`).expect(200)).body;
  assert.equal(recent.mensajes.length, 50); assert.equal(recent.hayMas, true);
  const older = (await agents[1].get(`/api/amistades/${id}/mensajes?antes=${recent.mensajes[0].id}`).expect(200)).body;
  const oldest = (await agents[1].get(`/api/amistades/${id}/mensajes?antes=${older.mensajes[0].id}`).expect(200)).body;
  assert.equal(older.mensajes.length, 50); assert.equal(oldest.mensajes.length, 25); assert.equal(oldest.hayMas, false);
  const all = [...oldest.mensajes, ...older.mensajes, ...recent.mensajes];
  assert.equal(new Set(all.map(message => message.id)).size, 125);
  const incremental = (await agents[1].get(`/api/amistades/${id}/mensajes?despues=${all[0].id}`).expect(200)).body;
  assert.equal(incremental.mensajes[0].id, all[1].id); assert.equal(incremental.hayMas, true);
  await agents[1].post(`/api/amistades/${id}/leidos`).send({ hasta: all.at(-1).id }).expect(200);
  await agents[1].post(`/api/amistades/${id}/leidos`).send({ hasta: all[0].id }).expect(200);
  assert.equal((await agents[1].get('/api/amistades/resumen')).body.mensajes, 0);
  assert.equal((await agents[1].get('/api/amistades')).body.amistades[0].sin_leer, 0);
  const other = await connect(0, 2), foreignMessage = await send(other);
  await agents[1].post(`/api/amistades/${id}/leidos`).send({ hasta: foreignMessage.id }).expect(400);
  for (const query of ['antes=0', 'despues[]=1', 'antes=1&despues=2', 'pagina=1']) await agents[0].get(`/api/amistades/${id}/mensajes?${query}`).expect(400);
});

test('eliminar amistad revoca el chat y elimina mensajes, incluso al enviar simultáneamente', async () => {
  const id = await connect();
  await send(id);
  const [deletion, message] = await Promise.all([
    agents[1].delete(`/api/amistades/${id}`).send({}),
    agents[0].post(`/api/amistades/${id}/mensajes`).send({ contenido: 'Simultáneo', claveCliente: randomUUID() }),
  ]);
  assert.equal(deletion.status, 200); assert.ok([201, 404].includes(message.status));
  assert.equal((await pool.query('SELECT count(*)::integer AS total FROM public.mensajes_amigos WHERE amistad_id = $1', [id])).rows[0].total, 0);
  await agents[0].get(`/api/amistades/${id}/mensajes`).expect(404);
  const replacement = await connect();
  assert.notEqual(replacement, id);
  assert.equal((await agents[0].get(`/api/amistades/${replacement}/mensajes`)).body.mensajes.length, 0);
});

test('clasificación de amigos incluye al usuario y amistades aceptadas, conservando el puesto global', async () => {
  const id = await connect();
  await invite(0, 2);
  const global = (await agents[0].get('/api/clasificacion')).body;
  const friends = (await agents[0].get('/api/clasificacion?ambito=amigos').expect(200)).body;
  assert.deepEqual(new Set(friends.usuarios.map(user => user.id)), new Set([users[0].id, users[1].id]));
  assert.equal(friends.usuarios.find(user => user.id === users[1].id).puesto, global.usuarios.find(user => user.id === users[1].id).puesto);
  await agents[0].delete(`/api/amistades/${id}`).send({}).expect(200);
  assert.equal((await agents[0].get('/api/clasificacion?ambito=amigos')).body.total, 1);
  await request(app).get('/api/clasificacion?ambito=amigos').expect(401);
});

test('reportar exige sesión, amistad aceptada y motivo válido; la evidencia procede del servidor', async () => {
  const id = await invite();
  const payload = { motivo: 'spam', detalles: ' Mensajes repetidos. ' };
  await request(app).post(`/api/amistades/${id}/reportar`).send(payload).expect(401);
  await agents[0].post(`/api/amistades/${id}/reportar`).send(payload).expect(403);
  await agents[1].post(`/api/amistades/${id}/aceptar`).send({}).expect(200);
  await agents[2].post(`/api/amistades/${id}/reportar`).send(payload).expect(404);
  await agents[0].post(`/api/amistades/${id}/reportar`).send(payload).expect(400);
  for (const body of [{ motivo: 'falso' }, { motivo: ['spam'] }, { motivo: 'spam', detalles: 'a'.repeat(1001) }, { motivo: 'spam', detalles: '\0' }, { motivo: 'spam', detalles: {} }]) {
    await agents[0].post(`/api/amistades/${id}/reportar`).send(body).expect(400);
  }
  await pool.query(`INSERT INTO public.mensajes_amigos (amistad_id, emisor_id, contenido, clave_cliente)
    SELECT $1, $2, 'Mensaje ' || n, gen_random_uuid() FROM generate_series(1, 60) n`, [id, users[1].id]);
  const original = await send(id, 0, 'Respuesta propia');
  const response = await agents[0].post(`/api/amistades/${id}/reportar`).send({ ...payload, mensajes: [{ contenido: 'Evidencia falsa' }], denunciadoId: users[2].id }).expect(201);
  assert.deepEqual(response.body, { ok: true });
  const { rows: [report] } = await pool.query('SELECT * FROM public.reportes_chat WHERE amistad_id = $1', [id]);
  assert.equal(report.denunciante_id, users[0].id); assert.equal(report.denunciado_id, users[1].id);
  assert.equal(report.alias_denunciado, users[1].alias); assert.equal(report.motivo, 'spam');
  assert.equal(report.detalles, 'Mensajes repetidos.'); assert.equal(report.mensajes.length, 50);
  assert.equal(report.mensajes.at(-1).id, original.id);
  assert.equal(report.mensajes[0].contenido, 'Mensaje 12');
  assert.doesNotMatch(JSON.stringify(report.mensajes), /Evidencia falsa|email|password|clave_cliente/);
  await agents[2].get(`/api/amistades/${id}/reportes`).expect(404);
  const own = (await agents[0].get('/api/amistades')).body.amistades[0];
  const other = (await agents[1].get('/api/amistades')).body.amistades[0];
  assert.equal(own.reportado, true); assert.equal(other.reportado, false);
  assert.doesNotMatch(JSON.stringify(other), /detalles|motivo|mensajes|denunciante/);
});

test('reportes concurrentes no se duplican y se conservan al eliminar la amistad', async () => {
  const id = await connect();
  await send(id, 1, 'Mensaje reportado');
  const responses = await Promise.all([0, 1].map(() => agents[0].post(`/api/amistades/${id}/reportar`).send({ motivo: 'acoso' })));
  assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
  await agents[1].post(`/api/amistades/${id}/reportar`).send({ motivo: 'otro' }).expect(201);
  await agents[0].delete(`/api/amistades/${id}`).send({}).expect(200);
  const { rows } = await pool.query('SELECT amistad_id, mensajes FROM public.reportes_chat');
  assert.equal(rows.length, 2);
  assert.ok(rows.every(report => report.amistad_id === null && report.mensajes[0].contenido === 'Mensaje reportado'));
  assert.equal((await pool.query('SELECT count(*)::integer AS total FROM public.mensajes_amigos WHERE amistad_id = $1', [id])).rows[0].total, 0);
});

test('retos privados, caducidad, cancelación y aceptación simultánea', async () => {
  const amistadId = await invite();
  const url = '/api/duelos/invitaciones';
  const create = (index = 0) => agents[index].post(url).send({ amistadId, dificultad: 'media' });
  await create().expect(403);
  await agents[1].post(`/api/amistades/${amistadId}/aceptar`).send({}).expect(200);
  await agents[0].post(url).send({ amistadId, dificultad: 'otra' }).expect(400);
  const challenge = async () => (await create().expect(201)).body.mensaje.invitacion;
  const first = await challenge();
  const path = `${url}/${first.id}`;
  await create(1).expect(409);
  await agents[2].get(path).expect(404);
  await agents[2].post(path + '/aceptar').send({}).expect(404);
  await agents[0].post(path + '/aceptar').send({}).expect(403);
  await agents[1].post(path + '/cancelar').send({}).expect(403);
  const messages = await agents[1].get(`/api/amistades/${amistadId}/mensajes`).expect(200);
  assert.equal(messages.body.mensajes[0].invitacion.id, first.id);
  assert.equal((await agents[1].get('/api/amistades/resumen')).body.mensajes, 1);
  await agents[0].post(path + '/cancelar').send({}).expect(200);
  await agents[1].post(path + '/aceptar').send({}).expect(409);
  const rejected = await challenge();
  await agents[1].post(`${url}/${rejected.id}/rechazar`).send({}).expect(200);
  const expired = await challenge();
  await pool.query('UPDATE public.invitaciones_duelo SET expira_en = now() WHERE id = $1', [expired.id]);
  await agents[1].post(`${url}/${expired.id}/aceptar`).send({}).expect(409);
  const last = await challenge();
  const accept = () => agents[1].post(`${url}/${last.id}/aceptar`).send({});
  const room = (await agents[0].post('/api/duelos').send({}).expect(201)).body.duelo;
  const busy = await accept().expect(409);
  assert.ok(!busy.text.includes(room.codigo));
  await agents[0].post(`/api/duelos/${room.codigo}/abandonar`).send({}).expect(200);
  const results = await Promise.all([accept(), accept()]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const accepted = (await agents[0].get(`${url}/${last.id}`)).body.invitacion;
  const { duelo } = (await agents[1].get('/api/duelos/' + accepted.codigo).expect(200)).body;
  assert.equal(duelo.modalidad, 'casual');
  assert.equal(duelo.ejercicio.dificultad, 'media');
  assert.equal(duelo.jugadores.length, 2);
  await agents[0].post(`/api/duelos/${duelo.codigo}/abandonar`).send({}).expect(200);
  const deleted = await challenge();
  await agents[1].delete(`/api/amistades/${amistadId}`).send({}).expect(200);
  await agents[1].post(`${url}/${deleted.id}/aceptar`).send({}).expect(404);
});
