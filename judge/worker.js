import pg from 'pg';
import { setTimeout } from 'node:timers/promises';
import { config } from '../backend/src/config.js';
import { processNext } from './queue.js';

const client = new pg.Client(config.database);
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopping = true; });
client.on('error', () => { stopping = true; console.error('El juez ha perdido la conexión con PostgreSQL. Reinicia el worker.'); });
try {
  await client.connect();
  const { rows } = await client.query('SELECT pg_try_advisory_lock(176215, 2) AS locked');
  if (!rows[0].locked) throw new Error('Ya hay un juez procesando la cola de práctica y duelos.');
  console.log('Juez activo. Esperando envíos de práctica y duelos en Java 21…');
  while (!stopping) {
    if (!await processNext(client)) await setTimeout(1000);
  }
} catch (error) {
  console.error('El juez se ha detenido:', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
