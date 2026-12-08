import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';

const pool = { query() { throw new Error('Estas pruebas no deben consultar la base de datos.'); } };

async function checkOrigins(options, allowed, denied) {
  const { app, store } = createApp({ pool, sessionSecret: 'secreto-exclusivo-pruebas-origen', ...options });
  try {
    for (const origin of allowed) {
      // Un formulario vacío llega a validación si el origen está permitido.
      await request(app).post('/api/auth/login').set('Origin', origin).set('Sec-Fetch-Site', 'same-origin').send({}).expect(400);
    }
    for (const origin of denied) {
      await request(app).post('/api/auth/login').set('Origin', origin).send({}).expect(403);
    }
    await request(app).post('/api/auth/login').set('Origin', allowed[0]).set('Sec-Fetch-Site', 'cross-site').send({}).expect(403);
  } finally {
    store.close();
  }
}

test('desarrollo permite localhost y 127.0.0.1 en el puerto y protocolo configurados', async () => {
  const allowed = ['http://127.0.0.1:5173', 'http://localhost:5173'];
  const denied = ['http://localhost:5174', 'http://127.0.0.1:3000', 'https://localhost:5173', 'http://localhost.evil.example:5173', 'null'];
  for (const origin of allowed) await checkOrigins({ origin }, allowed, denied);
});

test('producción permite únicamente el origen configurado, incluso si es local', async () => {
  await checkOrigins({ production: true, origin: 'https://127.0.0.1:5173' },
    ['https://127.0.0.1:5173'], ['https://localhost:5173', 'http://127.0.0.1:5173']);
});

test('un origen de desarrollo que no sea local sigue requiriendo coincidencia exacta', async () => {
  await checkOrigins({ origin: 'http://leetbattle.test:5173' },
    ['http://leetbattle.test:5173'], ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://otro.test:5173']);
});
