import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processNext } from '../queue.js';
import { judge } from '../judge.mjs';

const submission = { id: '1', codigo: 'class Main {}', lenguaje: 'java', evaluacion_habilitada: true,
  tests: [{ input: '', expected: '' }] };

test('la cola guarda un veredicto normal y permite continuar', async () => {
  const calls = [];
  const pool = { async query(sql, values) {
    calls.push({ sql, values });
    return { rows: sql.startsWith('SELECT') ? [submission] : [] };
  } };
  assert.equal(await processNext(pool, async () => ({ verdict: 'ACCEPTED', message: 'Correcto' })), true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].values[1], 'aceptado');
});

test('un fallo de limpieza detiene el procesamiento y conserva el envío pendiente', async () => {
  const calls = [];
  const pool = { async query(sql) { calls.push(sql); return { rows: [submission] }; } };
  const dockerCalls = [];
  const runDocker = async (args) => {
    dockerCalls.push(args[0]);
    if (args[0] === 'image') return { code: 0 };
    // Simula un create interrumpido y la imposibilidad de confirmar su eliminación.
    return { code: 1, stderr: 'Docker no disponible' };
  };
  await assert.rejects(processNext(pool, (source, problem) => judge(source, problem, { runDocker })), /limpieza/);
  assert.deepEqual(dockerCalls, ['image', 'create', 'rm']);
  assert.equal(calls.length, 1, 'No debe escribir un veredicto ni retirar más trabajos');
  await assert.rejects(judge(submission.codigo, { tests: submission.tests }, { runDocker }), /reiniciarse/);
  assert.equal(dockerCalls.length, 3, 'No debe evaluar más código tras perder la limpieza');
});
