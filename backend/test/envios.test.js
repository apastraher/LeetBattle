import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { loadBatteries } from '../../scripts/generar-pruebas.mjs';
import { readFile } from 'node:fs/promises';

if (config.production) throw new Error('Estas pruebas no se ejecutan en producción.');
const pool = new pg.Client(process.env.TEST_DATABASE_URL ? { connectionString: process.env.TEST_DATABASE_URL } : config.database);
const { app, store } = createApp({ pool, sessionSecret: 'secreto-pruebas-practica', origin: 'http://127.0.0.1:5173', submissionLimit: 100 });
const agents = [request.agent(app), request.agent(app)];
const users = [];
let exercise;
let disabled;
before(async () => {
  await pool.connect(); await pool.query('BEGIN');
  for (const agent of agents) {
    const alias = `env_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const { body } = await agent.post('/api/auth/register').send({ alias, email: `${alias}@example.test`, password: 'Prueba segura 123', confirmPassword: 'Prueba segura 123' }).expect(201);
    users.push(body.user);
  }
  exercise = (await pool.query("SELECT id FROM public.ejercicios WHERE fuente = 'aceptaelreto.com' AND id_en_fuente = '116'")).rows[0].id;
  disabled = (await pool.query("INSERT INTO public.ejercicios (titulo,enunciado,dificultad) VALUES ('Ejercicio todavía sin pruebas','Pendiente de revisión','facil') RETURNING id")).rows[0].id;
});
after(async () => { store.close(); await pool.query('ROLLBACK'); await pool.end(); });

test('exige sesión y valida ejercicio, lenguaje, tamaño y disponibilidad', async () => {
  await request(app).get(`/api/envios?ejercicio_id=${exercise}`).expect(401);
  await request(app).post('/api/envios').send({}).expect(401);
  for (const values of [{ ejercicio_id: '../1' }, { ejercicio_id: '9223372036854775808' }, { lenguaje: 'python' }, { codigo: '' }, { codigo: '\0' }, { codigo: 'ñ'.repeat(17000) }]) {
    await agents[0].post('/api/envios').send({ ejercicio_id: exercise, lenguaje: 'java', codigo: 'class Main {}', ...values }).expect(400);
  }
  await agents[1].post('/api/envios').send({ ejercicio_id: disabled, lenguaje: 'java', codigo: 'class Main {}' }).expect(409);
  await agents[1].post('/api/envios').send({ ejercicio_id: '9223372036854775807', lenguaje: 'java', codigo: 'class Main {}' }).expect(404);
});

test('persiste pendiente, limita duplicados y mantiene privados el código y los envíos ajenos', async () => {
  const codigo = 'public class Main { /* solución privada */ }';
  const { body } = await agents[1].post('/api/envios').send({ ejercicio_id: exercise, lenguaje: 'java', codigo }).expect(202);
  assert.equal(body.envio.veredicto, 'pendiente');
  assert.equal(body.envio.ejercicio_id, exercise);
  assert.equal(body.envio.codigo, undefined);
  assert.equal((await pool.query('SELECT codigo FROM public.envios WHERE id = $1', [body.envio.id])).rows[0].codigo, codigo);
  await agents[1].post('/api/envios').send({ ejercicio_id: exercise, lenguaje: 'java', codigo }).expect(409);
  await agents[0].get(`/api/envios/${body.envio.id}`).expect(404);
  assert.deepEqual((await agents[0].get(`/api/envios?ejercicio_id=${exercise}`).expect(200)).body.envios, []);
  await pool.query("UPDATE public.envios SET veredicto = 'aceptado', mensaje = 'Supera las pruebas.', evaluado_en = CURRENT_TIMESTAMP WHERE id = $1", [body.envio.id]);
  const detail = await agents[1].get(`/api/envios/${body.envio.id}`).expect(200);
  assert.equal(detail.body.envio.veredicto, 'aceptado');
  assert.ok(detail.body.envio.evaluado_en);
  const history = await agents[1].get(`/api/envios?ejercicio_id=${exercise}`).expect(200);
  assert.equal(history.body.envios[0].id, body.envio.id);
  assert.ok(!JSON.stringify(history.body).includes('solución privada'));
  // El siguiente envío sí se admite una vez terminada la evaluación.
  await agents[1].post('/api/envios').send({ ejercicio_id: exercise, lenguaje: 'java', codigo }).expect(202);
});

test('el detalle solo habilita la evaluación preparada y nunca publica pruebas privadas', async () => {
  const { body } = await request(app).get(`/api/ejercicios/${exercise}`).expect(200);
  assert.equal(body.ejercicio.evaluacion_habilitada, true);
  assert.equal(body.ejercicio.ejemplos.length, 1);
  assert.equal(body.ejercicio.tests, undefined);
  assert.equal((await request(app).get(`/api/ejercicios/${disabled}`).expect(200)).body.ejercicio.evaluacion_habilitada, false);
  await agents[0].get('/api/envios?ejercicio_id[]=1').expect(400);
  await agents[0].get('/api/envios/0').expect(400);
});

test('los ocho ejercicios nuevos aceptan envíos y sus baterías persistidas siguen siendo privadas', async () => {
  for (const battery of await loadBatteries()) {
    const { rows: [exercise] } = await pool.query('SELECT id FROM public.ejercicios WHERE fuente=$1 AND id_en_fuente=$2',[battery.source,battery.sourceId]);
    const { rows: stored } = await pool.query('SELECT entrada, salida_esperada FROM public.casos_prueba WHERE ejercicio_id=$1 AND NOT es_ejemplo ORDER BY id',[exercise.id]);
    assert.deepEqual(stored,battery.tests.map(t=>({entrada:t.input,salida_esperada:t.expected})));
    const detail=(await request(app).get(`/api/ejercicios/${exercise.id}`).expect(200)).body.ejercicio;
    assert.equal(detail.evaluacion_habilitada,true);
    const examples=JSON.parse(await readFile(new URL(`../../judge/problems/${battery.id}/examples.json`,import.meta.url),'utf8'));
    assert.deepEqual(detail.ejemplos,examples.map(c=>({entrada:c.input,salida:c.expected})));
    const { body }=await agents[0].post('/api/envios').send({ejercicio_id:exercise.id,lenguaje:'java',codigo:'class Main {}'}).expect(202);
    await pool.query("UPDATE public.envios SET veredicto='error_compilacion' WHERE id=$1",[body.envio.id]);
  }
});
