import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { matchingStep, secretVault, totp } from '../src/auth/totp.js';
import sharp from 'sharp';
import jsQR from 'jsqr';

if (config.production) throw new Error('Estas pruebas no se ejecutan en producción.');
const pool = new pg.Client(process.env.TEST_DATABASE_URL ? { connectionString: process.env.TEST_DATABASE_URL } : config.database);
const { app, store } = createApp({ pool, sessionSecret: 'secreto-estable-pruebas-perfil-123456', origin: 'http://127.0.0.1:5173', authLimit: 100, avatarLimit: 100 });
const password = 'Prueba perfil segura 123 ñ';
async function account() {
  const alias = `perfil_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
  const agent = request.agent(app);
  const { body } = await agent.post('/api/auth/register').send({ alias, email: `${alias}@example.test`, password, confirmPassword: password }).expect(201);
  return { agent, user: body.user };
}
before(async () => { await pool.connect(); await pool.query('BEGIN'); });
after(async () => { store.close(); await pool.query('ROLLBACK'); await pool.end(); });

test('TOTP coincide con los vectores SHA1 de RFC 6238, rechaza repetición y cifra con autenticación', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  for (const [seconds, expected] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) {
    assert.equal(totp(secret, Math.floor(seconds / 30)), expected);
  }
  assert.equal(matchingStep(secret, '287082', -1, 59000), 1);
  assert.equal(matchingStep(secret, '287082', 1, 59000), null);
  assert.equal(matchingStep(secret, '287082', -1, 150000), null);
  assert.equal(matchingStep(secret, {}, -1), null);
  const vault = secretVault('secreto de prueba');
  const encrypted = vault.encrypt(secret);
  assert.ok(!encrypted.includes(secret));
  assert.equal(vault.decrypt(encrypted), secret);
  assert.throws(() => secretVault('otra clave').decrypt(encrypted));
});

test('todas las operaciones del perfil exigen sesión', async () => {
  await request(app).get('/api/perfil').expect(401);
  await request(app).get('/api/perfil/estadisticas').expect(401);
  await request(app).get('/api/perfil/avatar').expect(401);
  for (const path of ['', '/avatar', '/editor', '/password', '/2fa/setup', '/2fa/enable', '/2fa/cancel', '/2fa/disable', '/sesiones/cerrar-otras']) {
    await request(app).post(`/api/perfil${path}`).send({}).expect(401);
  }
});

test('edita datos propios, valida alias y longitudes y no publica secretos', async () => {
  const { agent, user } = await account();
  const other = await account();
  const values = { alias: `${user.alias}_x`, nombre: 'Andoni', biografia: 'Aprendiendo Java ñ' };
  const { body } = await agent.post('/api/perfil').send({ ...values, id: other.user.id, puntuacion: 99999 }).expect(200);
  assert.equal(body.profile.alias, values.alias);
  assert.equal(body.profile.puntuacion, 1000);
  assert.equal((await agent.get('/api/auth/me')).body.user.alias, values.alias);
  assert.equal((await agent.get('/api/perfil')).body.profile.biografia, values.biografia);
  assert.equal((await other.agent.get('/api/perfil')).body.profile.alias, other.user.alias);
  for (const changes of [{ alias: 'x' }, { alias: {} }, { nombre: 'a'.repeat(81) }, { biografia: 'a'.repeat(281) }]) {
    await agent.post('/api/perfil').send({ ...values, ...changes }).expect(400);
  }
  await agent.post('/api/perfil').send({ ...values, alias: other.user.alias.toUpperCase() }).expect(409);
  assert.ok(!JSON.stringify(body).includes('password_hash'));
  assert.ok(!JSON.stringify(body).includes('version_seguridad'));
});

test('preferencias del editor persistentes por cuenta y validadas en servidor', async () => {
  const { agent, user } = await account();
  const settings = { fontSize: 22, tabSize: 2, lineWrapping: false, lineNumbers: false, autocomplete: false, layout: 'left', editorWidth: 65, rivalNotifications: false };
  await agent.post('/api/perfil/editor').send(settings).expect(200);
  const another = request.agent(app);
  await another.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  assert.deepEqual((await another.get('/api/perfil')).body.profile.editor, settings);
  for (const changes of [{ fontSize: 100 }, { fontSize: '16' }, { tabSize: 3 }, { lineNumbers: 'false' }, { rivalNotifications: 'false' }, { layout: 'invalid' }, { editorWidth: 71 }, { secret: true }, { constructor: true }]) {
    await agent.post('/api/perfil/editor').send({ ...settings, ...changes }).expect(400);
  }
  await agent.post('/api/perfil/editor').send({ ...settings, layout: 'stacked-left' }).expect(200);
  assert.equal((await another.get('/api/perfil')).body.profile.editor.layout, 'stacked-left');
});

test('estadísticas reales: distingue soluciones, ejercicios únicos, pendientes y errores internos', async () => {
  const { agent, user } = await account();
  const other = await account();
  const [solved, attempted] = (await pool.query('SELECT id, dificultad FROM public.ejercicios ORDER BY id LIMIT 2')).rows;
  const exercise = solved.id;
  for (const verdict of ['aceptado', 'aceptado', 'respuesta_incorrecta', 'error_compilacion', 'pendiente', 'error_interno']) {
    await pool.query('INSERT INTO public.envios (usuario_id, ejercicio_id, codigo, lenguaje, veredicto) VALUES ($1, $2, $3, $4, $5)', [user.id, exercise, 'codigo privado', 'java', verdict]);
  }
  const { body } = await agent.get('/api/perfil/estadisticas').expect(200);
  assert.deepEqual(body.totals, { envios: 6, aceptados: 2, resueltos: 1, errores: 2, pendientes: 1, errores_internos: 1 });
  assert.equal(body.recent.length, 6);
  const available = (await pool.query('SELECT count(*)::int AS total FROM public.ejercicios WHERE dificultad = $1', [solved.dificultad])).rows[0].total;
  assert.deepEqual(body.difficulties.find(item => item.dificultad === solved.dificultad),
    { dificultad: solved.dificultad, total: 1, disponibles: available });
  assert.ok(!JSON.stringify(body).includes('codigo privado'));
  assert.equal((await other.agent.get('/api/perfil/estadisticas')).body.totals.envios, 0);

  await pool.query("INSERT INTO public.envios (usuario_id, ejercicio_id, codigo, lenguaje, veredicto) VALUES ($1, $2, 'codigo privado', 'java', 'respuesta_incorrecta')", [user.id, attempted.id]);
  const catalog = (await agent.get('/api/ejercicios').expect(200)).body.ejercicios;
  assert.equal(catalog.find(item => item.id === solved.id).estado_personal, 'resuelto');
  assert.equal(catalog.find(item => item.id === attempted.id).estado_personal, 'intentado');
  assert.ok(catalog.some(item => item.estado_personal === 'sin_intentar'));
  const otherCatalog = (await other.agent.get('/api/ejercicios').expect(200)).body.ejercicios;
  assert.equal(otherCatalog.find(item => item.id === solved.id).estado_personal, 'sin_intentar');
  const publicCatalog = await request(app).get('/api/ejercicios').expect(200);
  assert.doesNotMatch(JSON.stringify(publicCatalog.body), /estado_personal|codigo privado/);
});

test('cambiar contraseña exige contraseña actual e invalida otras sesiones manteniendo la propia', async () => {
  const { agent, user } = await account();
  const other = request.agent(app);
  await other.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  const next = 'Nueva contraseña segura 123';
  await agent.post('/api/perfil/password').send({ currentPassword: 'incorrecta', password: next, confirmPassword: next }).expect(400);
  await agent.post('/api/perfil/password').send({ currentPassword: password, password: next, confirmPassword: 'diferente' }).expect(400);
  await agent.post('/api/perfil/password').send({ currentPassword: password, password: next, confirmPassword: next }).expect(200);
  await agent.get('/api/auth/me').expect(200);
  await other.get('/api/perfil').expect(401);
  await other.post('/api/auth/login').send({ identifier: user.alias, password }).expect(401);
  await other.post('/api/auth/login').send({ identifier: user.alias, password: next }).expect(200);
});

test('2FA: confirmación, acceso en dos fases, códigos de un uso, privacidad y desactivación', async () => {
  const { agent, user } = await account();
  const other = request.agent(app);
  await other.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  await agent.post('/api/perfil/2fa/setup').send({ currentPassword: 'incorrecta' }).expect(400);
  const { body: setup } = await agent.post('/api/perfil/2fa/setup').send({ currentPassword: password }).expect(200);
  assert.match(setup.qrCode, /^data:image\/png;base64,/);
  const { data: pixels, info } = await sharp(Buffer.from(setup.qrCode.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const decoded = jsQR(new Uint8ClampedArray(pixels), info.width, info.height);
  assert.ok(decoded, 'El QR debe ser legible por un decodificador independiente.');
  const uri = new URL(decoded.data);
  assert.equal(uri.protocol, 'otpauth:'); assert.equal(uri.hostname, 'totp');
  assert.equal(decodeURIComponent(uri.pathname.slice(1)), `LeetBattle:${user.email}`);
  assert.equal(uri.searchParams.get('secret'), setup.secret);
  assert.equal(uri.searchParams.get('issuer'), 'LeetBattle');
  assert.equal(uri.searchParams.get('algorithm'), 'SHA1');
  assert.equal(uri.searchParams.get('digits'), '6'); assert.equal(uri.searchParams.get('period'), '30');
  assert.equal((await agent.get('/api/perfil')).body.profile.twoFactorEnabled, false);
  await agent.post('/api/perfil/2fa/enable').send({ code: 'invalid' }).expect(400);
  const code = totp(uri.searchParams.get('secret'));
  const { body: enabled } = await agent.post('/api/perfil/2fa/enable').send({ code }).expect(200);
  assert.equal(enabled.profile.twoFactorEnabled, true);
  assert.equal(enabled.recoveryCodes.length, 8);
  const stored = (await pool.query('SELECT * FROM public.usuarios WHERE id = $1', [user.id])).rows[0];
  assert.notEqual(stored.totp_secreto, setup.secret);
  assert.ok(!stored.codigos_recuperacion.includes(enabled.recoveryCodes[0]));
  await other.get('/api/auth/me').expect(401);
  const challenge = await other.post('/api/auth/login').send({ identifier: user.alias, password, rememberMe: true }).expect(200);
  assert.doesNotMatch(challenge.headers['set-cookie'][0], /Expires=/i);
  assert.equal(challenge.body.requiresTwoFactor, true);
  assert.equal(challenge.body.user, undefined);
  await other.get('/api/perfil').expect(401);
  await other.post('/api/auth/login/verify').send({ code }).expect(401);
  const verified = await other.post('/api/auth/login/verify').send({ code: enabled.recoveryCodes[0], rememberMe: false }).expect(200);
  assert.match(verified.headers['set-cookie'][0], /Expires=/i);
  await other.get('/api/auth/me').expect(200);
  await other.post('/api/auth/logout').send({}).expect(200);
  await other.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  await other.post('/api/auth/login/verify').send({ code: enabled.recoveryCodes[0] }).expect(401);
  const concurrent = await Promise.all([other.post('/api/auth/login/verify').send({ code: enabled.recoveryCodes[1] }), other.post('/api/auth/login/verify').send({ code: enabled.recoveryCodes[1] })]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 401]);
  const snapshot = (await agent.get('/api/perfil')).body.profile;
  assert.equal(snapshot.recoveryCodesRemaining, 6);
  assert.ok(!JSON.stringify(snapshot).includes(setup.secret));
  assert.equal(snapshot.recoveryCodes, undefined);
  await agent.post('/api/perfil/password').send({ currentPassword: password, password: 'Otra clave segura', confirmPassword: 'Otra clave segura' }).expect(400);
  const { body: changed } = await agent.post('/api/perfil/password').send({ currentPassword: password, password: 'Otra clave segura', confirmPassword: 'Otra clave segura', code: enabled.recoveryCodes[2] }).expect(200);
  assert.equal(changed.profile.recoveryCodesRemaining, 5);
  await agent.post('/api/perfil/2fa/disable').send({ currentPassword: 'Otra clave segura' }).expect(400);
  await agent.post('/api/perfil/2fa/disable').send({ currentPassword: 'Otra clave segura', code: enabled.recoveryCodes[3] }).expect(200);
  assert.equal((await agent.get('/api/perfil')).body.profile.twoFactorEnabled, false);
  const normal = await other.post('/api/auth/login').send({ identifier: user.alias, password: 'Otra clave segura' }).expect(200);
  assert.equal(normal.body.user.id, user.id);
  assert.doesNotMatch(normal.headers['set-cookie'][0], /Expires=/i);
  for (const rememberMe of [true, false]) {
    await other.post('/api/auth/login').send({ identifier: user.alias, password: 'Otra clave segura', rememberMe }).expect(200);
    const renewed = await other.post('/api/perfil/sesiones/cerrar-otras').send({ currentPassword: 'Otra clave segura' }).expect(200);
    assert.equal(/Expires=/i.test(renewed.headers['set-cookie'][0]), rememberMe);
  }
});

test('cerrar otras sesiones exige reautenticación y conserva la actual', async () => {
  const { agent, user } = await account();
  const other = request.agent(app);
  await other.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  await agent.post('/api/perfil/sesiones/cerrar-otras').send({ currentPassword: 'incorrecta' }).expect(400);
  await agent.post('/api/perfil/sesiones/cerrar-otras').send({ currentPassword: password }).expect(200);
  await agent.get('/api/auth/me').expect(200);
  await other.get('/api/auth/me').expect(401);
});

test('configuración 2FA cancelada, caducada o sin clave estable no puede activarse', async () => {
  const { agent, user } = await account();
  const { body: first } = await agent.post('/api/perfil/2fa/setup').send({ currentPassword: password }).expect(200);
  await agent.post('/api/perfil/2fa/cancel').send({}).expect(200);
  await agent.post('/api/perfil/2fa/enable').send({ code: totp(first.secret) }).expect(400);
  const { body: second } = await agent.post('/api/perfil/2fa/setup').send({ currentPassword: password }).expect(200);
  await pool.query(`UPDATE public.sesiones SET sess = jsonb_set(sess::jsonb, '{totpSetup,expires}', '0')::json WHERE sess->>'userId' = $1`, [user.id]);
  await agent.post('/api/perfil/2fa/enable').send({ code: totp(second.secret) }).expect(400);
  const unavailable = createApp({ pool, sessionSecret: 'secreto-prueba-sin-configuracion-persistente', twoFactorAvailable: false, origin: 'http://127.0.0.1:5173' });
  try {
    const another = request.agent(unavailable.app);
    await another.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
    await another.post('/api/perfil/2fa/setup').send({ currentPassword: password }).expect(503);
  } finally { unavailable.store.close(); }
});

test('fotos PNG, JPG y WebP se normalizan y persisten sin metadatos ni acceso a otras cuentas', async () => {
  const { agent, user } = await account();
  const other = await account();
  let lastUrl;
  for (const format of ['png', 'jpeg', 'webp']) {
    const input = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#2563eb' } }).toFormat(format).withMetadata().toBuffer();
    const { body } = await agent.post('/api/perfil/avatar').send({ image: `data:image/${format};base64,${input.toString('base64')}`, usuario_id: other.user.id }).expect(200);
    assert.match(body.profile.avatarUrl, /^\/api\/perfil\/avatar\?v=[a-f0-9-]{36}$/);
    assert.notEqual(body.profile.avatarUrl, lastUrl);
    lastUrl = body.profile.avatarUrl;
    assert.equal(body.profile.foto_perfil, undefined);
    const photo = await agent.get(lastUrl).expect('Content-Type', /image\/webp/).expect(200);
    assert.equal(photo.headers['cache-control'], 'no-store');
    const metadata = await sharp(photo.body).metadata();
    assert.equal(metadata.width, 256); assert.equal(metadata.height, 256);
    assert.equal(metadata.exif, undefined); assert.equal(metadata.icc, undefined);
    const stored = (await pool.query('SELECT foto_perfil FROM public.usuarios WHERE id = $1', [user.id])).rows[0];
    assert.deepEqual(stored.foto_perfil, photo.body);
    assert.equal((await agent.get('/api/auth/me')).body.user.avatarUrl, lastUrl);
    await other.agent.get(lastUrl).expect(404);
  }
  await agent.post('/api/auth/logout').send({}).expect(200);
  const logged = await agent.post('/api/auth/login').send({ identifier: user.alias, password }).expect(200);
  assert.equal(logged.body.user.avatarUrl, lastUrl);
  const removed = await agent.post('/api/perfil/avatar').send({ image: null }).expect(200);
  assert.equal(removed.body.profile.avatarUrl, null);
  await agent.get(lastUrl).expect(404);
  assert.equal((await agent.get('/api/auth/me')).body.user.avatarUrl, null);
});

test('rechaza fotos corruptas, SVG, tipos falsos y cargas grandes sin alterar la foto guardada', async () => {
  const { agent } = await account();
  const input = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#2563eb' } }).png().toBuffer();
  const valid = `data:image/png;base64,${input.toString('base64')}`;
  const { body: initial } = await agent.post('/api/perfil/avatar').send({ image: valid }).expect(200);
  const invalid = [undefined, {}, '', 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64'),
    `data:image/jpeg;base64,${input.toString('base64')}`, 'data:image/png;base64,' + input.subarray(0, 30).toString('base64'),
    'data:image/png;base64,' + Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64')];
  for (const image of invalid) await agent.post('/api/perfil/avatar').send({ image }).expect(400);
  await agent.post('/api/perfil/avatar').send({ image: 'a'.repeat(3 * 1024 * 1024) }).expect(413);
  await agent.post('/api/perfil/avatar').set('Origin', 'https://externo.example').send({ image: valid }).expect(403);
  assert.equal((await agent.get('/api/perfil')).body.profile.avatarUrl, initial.profile.avatarUrl);
});
