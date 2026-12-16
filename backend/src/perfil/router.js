import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { authenticatorUri, consumeSecondFactor, matchingStep, newSecret, recoveryCodes, recoveryHash, secretVault } from '../auth/totp.js';
import QRCode from 'qrcode';
import { editorDefaults, validPreferences } from './validation.js';
import { randomUUID } from 'node:crypto';
import { publicUser } from '../auth/user.js';
import { normalizeAvatar } from './avatar.js';
import { setSessionPersistence } from '../auth/session.js';

const profile = (user) => ({ ...publicUser(user),
  nombre: user.nombre, biografia: user.biografia, twoFactorEnabled: !!user.totp_secreto,
  recoveryCodesRemaining: user.codigos_recuperacion.length,
  editor: { ...editorDefaults, ...user.preferencias_editor } });

export function createPerfilRouter({ pool, sessionSecret, twoFactorAvailable = true, limit = 20, avatarLimit = 10 }) {
  const router = Router();
  const vault = secretVault(sessionSecret);
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    skipSuccessfulRequests: true, message: { message: 'Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.' } });
  router.use(async (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ message: 'Inicia sesión para continuar.' });
    req.account = (await pool.query('SELECT * FROM public.usuarios WHERE id = $1', [req.session.userId])).rows[0];
    if (!req.account) return res.status(401).json({ message: 'Inicia sesión para continuar.' });
    next();
  });
  async function confirm(req, res, secondFactor = true) {
    const password = req.body?.currentPassword;
    if (typeof password !== 'string' || password.length > 128 || !await verifyPassword(password, req.account.password_hash)) {
      res.status(400).json({ message: 'La contraseña actual no es correcta.' }); return false;
    }
    if (secondFactor && req.account.totp_secreto && !await consumeSecondFactor(pool, vault, req.account, req.body?.code)) {
      res.status(400).json({ message: 'Código incorrecto, caducado o ya utilizado. Prueba con uno nuevo.' }); return false;
    }
    return true;
  }
  async function renew(req, version) {
    const id = req.account.id;
    const rememberMe = req.session.rememberMe;
    await new Promise((resolve, reject) => req.session.regenerate((err) => err ? reject(err) : resolve()));
    req.session.userId = id;
    req.session.securityVersion = version;
    setSessionPersistence(req.session, rememberMe);
    await new Promise((resolve, reject) => req.session.save((err) => err ? reject(err) : resolve()));
  }
  router.get('/', (req, res) => res.json({ profile: profile(req.account) }));
  router.get('/avatar', (req, res) => {
    if (!req.account.foto_perfil) return res.status(404).json({ message: 'No tienes una foto de perfil.' });
    res.type('image/webp').send(req.account.foto_perfil);
  });
  const avatarLimiter = rateLimit({ windowMs: 60 * 1000, limit: avatarLimit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Has cambiado la foto varias veces. Espera un minuto e inténtalo de nuevo.' } });
  router.post('/avatar', avatarLimiter, async (req, res) => {
    // null recupera el avatar inicial; cualquier otro valor debe ser una imagen válida.
    const remove = req.body?.image === null;
    const photo = remove ? null : await normalizeAvatar(req.body?.image);
    if (!remove && !photo) return res.status(400).json({ message: 'Elige una imagen JPG, PNG o WebP válida, sin animación, de hasta 2 MiB y 16 megapíxeles.' });
    const { rows } = await pool.query('UPDATE public.usuarios SET foto_perfil = $2, foto_version = $3 WHERE id = $1 RETURNING *',
      [req.account.id, photo, remove ? null : randomUUID()]);
    res.json({ profile: profile(rows[0]), message: remove ? 'Foto eliminada. Se muestra el avatar predeterminado.' : 'Foto de perfil actualizada.' });
  });
  router.post('/', async (req, res) => {
    const { alias, nombre, biografia } = req.body || {};
    if (typeof alias !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(alias) || typeof nombre !== 'string' || nombre.length > 80 || typeof biografia !== 'string' || biografia.length > 280) {
      return res.status(400).json({ message: 'Revisa el alias (3–24 letras, números o guiones bajos), el nombre (80 caracteres) y la biografía (280 caracteres).' });
    }
    try {
      const { rows } = await pool.query(`UPDATE public.usuarios SET alias = $2, nombre = $3, biografia = $4
        WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM public.usuarios WHERE lower(alias) = lower($2) AND id <> $1) RETURNING *`, [req.account.id, alias, nombre.trim(), biografia.trim()]);
      if (!rows[0]) return res.status(409).json({ message: 'Ese alias ya está en uso.' });
      res.json({ profile: profile(rows[0]) });
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ message: 'Ese alias ya está en uso.' });
      throw error;
    }
  });
  router.post('/editor', async (req, res) => {
    if (!validPreferences(req.body)) return res.status(400).json({ message: 'Las preferencias del editor no son válidas.' });
    const { rows } = await pool.query('UPDATE public.usuarios SET preferencias_editor = $2 WHERE id = $1 RETURNING *', [req.account.id, JSON.stringify({ ...editorDefaults, ...req.body })]);
    res.json({ profile: profile(rows[0]) });
  });
  router.get('/estadisticas', async (req, res) => {
    const id = req.account.id;
    const totals = (await pool.query(`SELECT count(*)::int AS envios,
      count(*) FILTER (WHERE veredicto = 'aceptado')::int AS aceptados,
      count(DISTINCT ejercicio_id) FILTER (WHERE veredicto = 'aceptado')::int AS resueltos,
      count(*) FILTER (WHERE veredicto NOT IN ('aceptado', 'pendiente', 'error_interno'))::int AS errores,
      count(*) FILTER (WHERE veredicto = 'pendiente')::int AS pendientes,
      count(*) FILTER (WHERE veredicto = 'error_interno')::int AS errores_internos
      FROM public.envios WHERE usuario_id = $1`, [id])).rows[0];
    const verdicts = (await pool.query('SELECT veredicto, count(*)::int AS total FROM public.envios WHERE usuario_id = $1 GROUP BY veredicto', [id])).rows;
    const recent = (await pool.query(`SELECT e.id, e.ejercicio_id, j.titulo, e.veredicto, e.enviado_en FROM public.envios e
      JOIN public.ejercicios j ON j.id = e.ejercicio_id WHERE e.usuario_id = $1 ORDER BY e.enviado_en DESC, e.id DESC LIMIT 10`, [id])).rows;
    const difficulties = (await pool.query(`SELECT j.dificultad, count(s.ejercicio_id)::int AS total, count(*)::int AS disponibles
      FROM public.ejercicios j LEFT JOIN (
        SELECT DISTINCT ejercicio_id FROM public.envios WHERE usuario_id = $1 AND veredicto = 'aceptado'
      ) s ON s.ejercicio_id = j.id
      GROUP BY j.dificultad`, [id])).rows;
    const ranks = (await pool.query('SELECT id, nombre, puntos_minimos FROM public.rangos ORDER BY puntos_minimos')).rows;
    res.json({ totals, verdicts, recent, difficulties, ranks });
  });
  router.post('/password', limiter, async (req, res) => {
    const { password, confirmPassword } = req.body || {};
    if (typeof password !== 'string' || password.length < 8 || password.length > 128 || password !== confirmPassword) return res.status(400).json({ message: 'Usa entre 8 y 128 caracteres y repite la nueva contraseña.' });
    if (password === req.body.currentPassword) return res.status(400).json({ message: 'Elige una contraseña distinta de la actual.' });
    if (!await confirm(req, res)) return;
    const { rows } = await pool.query(`UPDATE public.usuarios SET password_hash = $2, version_seguridad = version_seguridad + 1
      WHERE id = $1 AND version_seguridad = $3 RETURNING *`, [req.account.id, await hashPassword(password), req.account.version_seguridad]);
    if (!rows[0]) return res.status(409).json({ message: 'La seguridad de la cuenta ha cambiado. Vuelve a iniciar sesión.' });
    await renew(req, rows[0].version_seguridad);
    res.json({ message: 'Contraseña actualizada. Se han cerrado las otras sesiones.', profile: profile(rows[0]) });
  });
  router.post('/2fa/setup', limiter, async (req, res) => {
    if (!twoFactorAvailable) return res.status(503).json({ message: 'La verificación en dos pasos aún no está disponible en este servidor.' });
    if (req.account.totp_secreto) return res.status(409).json({ message: 'La verificación en dos pasos ya está activada.' });
    if (!await confirm(req, res, false)) return;
    const secret = newSecret();
    // Se genera localmente: la clave nunca se envía a un servicio de QR externo.
    const qrCode = await QRCode.toDataURL(authenticatorUri(secret, req.account.email), { type: 'image/png', width: 320, margin: 4, errorCorrectionLevel: 'M' });
    req.session.totpSetup = { secret: vault.encrypt(secret), expires: Date.now() + 10 * 60 * 1000 };
    await new Promise((resolve, reject) => req.session.save((err) => err ? reject(err) : resolve()));
    res.json({ secret, qrCode });
  });
  router.post('/2fa/enable', limiter, async (req, res) => {
    const setup = req.session.totpSetup;
    if (!setup || setup.expires < Date.now()) return res.status(400).json({ message: 'La configuración ha caducado. Iníciala de nuevo.' });
    const step = matchingStep(vault.decrypt(setup.secret), req.body?.code);
    if (step === null) return res.status(400).json({ message: 'El código no es correcto. Comprueba la hora de tu dispositivo.' });
    const codes = recoveryCodes();
    const { rows } = await pool.query(`UPDATE public.usuarios SET totp_secreto = $2, totp_ultimo_paso = $3,
      codigos_recuperacion = $4, version_seguridad = version_seguridad + 1
      WHERE id = $1 AND totp_secreto IS NULL AND version_seguridad = $5 RETURNING *`,
    [req.account.id, setup.secret, step, codes.map(recoveryHash), req.account.version_seguridad]);
    if (!rows[0]) return res.status(409).json({ message: 'La seguridad de la cuenta ha cambiado. Vuelve a iniciar sesión.' });
    await renew(req, rows[0].version_seguridad);
    res.json({ profile: profile(rows[0]), recoveryCodes: codes });
  });
  router.post('/2fa/cancel', async (req, res) => {
    delete req.session.totpSetup;
    await new Promise((resolve, reject) => req.session.save((err) => err ? reject(err) : resolve()));
    res.json({ message: 'Configuración cancelada.' });
  });
  router.post('/2fa/disable', limiter, async (req, res) => {
    if (!req.account.totp_secreto) return res.status(409).json({ message: 'La verificación en dos pasos ya está desactivada.' });
    if (!await confirm(req, res)) return;
    const { rows } = await pool.query(`UPDATE public.usuarios SET totp_secreto = NULL, totp_ultimo_paso = -1,
      codigos_recuperacion = '{}', version_seguridad = version_seguridad + 1
      WHERE id = $1 AND version_seguridad = $2 RETURNING *`, [req.account.id, req.account.version_seguridad]);
    if (!rows[0]) return res.status(409).json({ message: 'La seguridad de la cuenta ha cambiado. Vuelve a iniciar sesión.' });
    await renew(req, rows[0].version_seguridad);
    res.json({ profile: profile(rows[0]) });
  });
  router.post('/sesiones/cerrar-otras', limiter, async (req, res) => {
    if (!await confirm(req, res)) return;
    const { rows } = await pool.query(`UPDATE public.usuarios SET version_seguridad = version_seguridad + 1
      WHERE id = $1 AND version_seguridad = $2 RETURNING *`, [req.account.id, req.account.version_seguridad]);
    if (!rows[0]) return res.status(409).json({ message: 'La seguridad de la cuenta ha cambiado. Vuelve a iniciar sesión.' });
    await renew(req, rows[0].version_seguridad);
    res.json({ message: 'Se han cerrado todas las otras sesiones.', profile: profile(rows[0]) });
  });
  return router;
}
