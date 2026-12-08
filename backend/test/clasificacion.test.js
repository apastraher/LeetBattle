import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import sharp from 'sharp';

if (config.production) throw new Error('Estas pruebas no se ejecutan en producción.');
const pool = new pg.Client(process.env.TEST_DATABASE_URL ? { connectionString: process.env.TEST_DATABASE_URL } : config.database);
const { app, store } = createApp({ pool, sessionSecret: 'secreto-pruebas-clasificacion', origin: 'http://127.0.0.1:5173' });
const prefix = `rank_${randomUUID().replaceAll('-', '').slice(0, 8)}`;
const agents = [request.agent(app), request.agent(app), request.agent(app)];
const users = [];

before(async () => {
  await pool.connect();
  await pool.query('BEGIN');
  for (const [index, agent] of agents.entries()) {
    const alias = `${prefix}_${index}`;
    const response = await agent.post('/api/auth/register').send({ alias, email: `${alias}@example.test`, password: 'Prueba segura 123', confirmPassword: 'Prueba segura 123' }).expect(201);
    users.push(response.body.user);
  }
  await pool.query('UPDATE public.usuarios SET puntuacion = 5000 WHERE id = $1', [users[0].id]);
  await pool.query('UPDATE public.usuarios SET puntuacion = 1499 WHERE id = $1', [users[1].id]);
  await pool.query('UPDATE public.usuarios SET puntuacion = 5000 WHERE id = $1', [users[2].id]);
});
after(async () => { store.close(); await pool.query('ROLLBACK'); await pool.end(); });

test('clasificación real ordenada, empates, rangos límite y privacidad', async () => {
  const { body, headers } = await request(app).get(`/api/clasificacion?q=${prefix}`).expect(200);
  assert.deepEqual(body.usuarios.map((u) => u.id), [users[0].id, users[2].id, users[1].id]);
  assert.deepEqual(body.usuarios.map((u) => u.rango), ['diamante', 'diamante', 'bronce']);
  assert.equal(body.usuarios[0].puesto, body.usuarios[1].puesto);
  assert.equal(body.total, 3);
  assert.equal(body.yo, null);
  assert.equal(body.rangos.length, 5);
  assert.equal(headers['cache-control'], 'no-store');
  assert.equal(headers['set-cookie'], undefined);
  assert.doesNotMatch(JSON.stringify(body), /email|password|codigo|solicitante|sesion/);
  const { body: filtered } = await agents[0].get(`/api/clasificacion?ambito=mi-rango&q=${prefix}`).expect(200);
  assert.equal(filtered.total, 2);
  assert.equal(filtered.yo.id, users[0].id);
  assert.equal(filtered.yo.puntuacion, 5000);
  const { body: bronze } = await request(app).get(`/api/clasificacion?q=${prefix}&rango=bronce`).expect(200);
  assert.equal(bronze.usuarios[0].id, users[1].id);
  assert.equal(bronze.usuarios[0].puesto, body.usuarios[2].puesto);
});

test('contadores de envíos reales y ordenación por cada columna', async () => {
  const { rows: [exercise] } = await pool.query('SELECT id FROM public.ejercicios ORDER BY id LIMIT 1');
  await pool.query(`INSERT INTO public.envios (usuario_id, ejercicio_id, codigo, lenguaje, veredicto)
    VALUES ($1, $2, 'privado', 'java', 'aceptado'), ($1, $2, 'privado', 'java', 'pendiente')`, [users[1].id, exercise.id]);
  for (const order of ['envios', 'correctos']) {
    const { body } = await request(app).get(`/api/clasificacion?q=${prefix}&orden=${order}`).expect(200);
    assert.equal(body.usuarios[0].id, users[1].id);
    assert.equal(body.usuarios[0].envios, 2);
    assert.equal(body.usuarios[0].correctos, 1);
  }
  for (const order of ['puntos', 'usuario', 'envios', 'correctos']) {
    const { body } = await request(app).get(`/api/clasificacion?q=${prefix}&orden=${order}&direccion=asc`).expect(200);
    const values = body.usuarios.map((u) => u[order === 'puntos' ? 'puntuacion' : order === 'usuario' ? 'alias' : order]);
    assert.deepEqual(values, [...values].sort((a, b) => typeof a === 'string' ? a.localeCompare(b) : a - b));
  }
});

test('búsqueda literal, paginación sin duplicados y validación de filtros', async () => {
  await pool.query(`INSERT INTO public.usuarios (alias, email, password_hash, puntuacion)
    SELECT $1 || '_page_' || n, $1 || '_page_' || n || '@example.test', 'no-utilizado', n * 100 FROM generate_series(1, 25) n`, [prefix]);
  const { body: first } = await request(app).get(`/api/clasificacion?q=${prefix}_page_`).expect(200);
  const { body: second } = await request(app).get(`/api/clasificacion?q=${prefix}_page_&pagina=2`).expect(200);
  assert.equal(first.total, 25);
  assert.equal(first.paginas, 2);
  assert.equal(first.usuarios.length, 20);
  assert.equal(second.usuarios.length, 5);
  assert.equal(new Set([...first.usuarios, ...second.usuarios].map((u) => u.id)).size, 25);
  const literal = await request(app).get('/api/clasificacion?q=%25').expect(200);
  assert.equal(literal.body.total, 0);
  for (const query of ['orden=password_hash', 'orden[]=puntos', 'direccion=drop', 'pagina=0', 'pagina=1e2', 'pagina=10000000', 'rango=falso', 'ambito=privado', `q=${'a'.repeat(65)}`, 'q[]=a']) {
    await request(app).get(`/api/clasificacion?${query}`).expect(400);
  }
  await request(app).get('/api/clasificacion?ambito=amigos').expect(400);
  await request(app).get('/api/clasificacion?ambito=mi-rango').expect(401);
});

test('las rutas de solicitudes se han retirado', async () => {
  await request(app).get('/api/amistades').expect(404);
  await agents[0].post('/api/amistades').send({ alias: users[1].alias }).expect(404);
  await agents[0].post('/api/amistades/1/aceptar').send({}).expect(404);
  await agents[0].delete('/api/amistades/1').send({}).expect(404);
});

test('la clasificación publica la foto de cada jugador, sin sesión ni datos privados', async () => {
  const photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#2563eb' } }).png().toBuffer();
  await agents[0].post('/api/perfil/avatar').send({ image: `data:image/png;base64,${photo.toString('base64')}` }).expect(200);
  const { body } = await request(app).get(`/api/clasificacion?q=${prefix}`).expect(200);
  const player = body.usuarios.find((item) => item.id === users[0].id);
  const withoutPhoto = body.usuarios.find((item) => item.id === users[1].id);
  assert.match(player.avatarUrl, new RegExp(`^/api/clasificacion/${player.id}/avatar\\?v=`));
  assert.equal(withoutPhoto.avatarUrl, null);
  assert.doesNotMatch(JSON.stringify(body), /email|password|foto_perfil|foto_version|codigos_recuperacion|totp|preferencias_editor|biografia/);
  const image = await request(app).get(player.avatarUrl).expect('Content-Type', /image\/webp/).expect(200);
  assert.equal(image.headers['cache-control'], 'no-store');
  assert.equal(image.headers['set-cookie'], undefined);
  const saved = (await pool.query('SELECT foto_perfil FROM public.usuarios WHERE id = $1', [player.id])).rows[0];
  assert.deepEqual(image.body, saved.foto_perfil);
  const { body: logged } = await agents[0].get(`/api/clasificacion?q=${prefix}`).expect(200);
  assert.equal(logged.yo.avatarUrl, player.avatarUrl);
  await agents[1].get(player.avatarUrl).expect(200);
  await request(app).get(`/api/clasificacion/${users[1].id}/avatar?v=${randomUUID()}`).expect(404);
  for (const url of ['/api/clasificacion/0/avatar', '/api/clasificacion/no/avatar', '/api/clasificacion/9223372036854775808/avatar', `/api/clasificacion/${player.id}/avatar?v=invalid`, `/api/clasificacion/${player.id}/avatar?v[]=invalid`]) {
    await request(app).get(url).expect(400);
  }
  await agents[0].post('/api/perfil/avatar').send({ image: `data:image/png;base64,${photo.toString('base64')}` }).expect(200);
  await request(app).get(player.avatarUrl).expect(404);
  const { body: updated } = await request(app).get(`/api/clasificacion?q=${prefix}`).expect(200);
  const newUrl = updated.usuarios.find((item) => item.id === player.id).avatarUrl;
  assert.notEqual(newUrl, player.avatarUrl);
  await request(app).get(newUrl).expect(200);
  await agents[0].post('/api/perfil/avatar').send({ image: null }).expect(200);
  await request(app).get(newUrl).expect(404);
  const { body: removed } = await request(app).get(`/api/clasificacion?q=${prefix}`).expect(200);
  assert.equal(removed.usuarios.find((item) => item.id === player.id).avatarUrl, null);
});
