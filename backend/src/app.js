import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createAuthRouter } from './auth/router.js';
import { createEjerciciosRouter } from './ejercicios/router.js';
import { createClasificacionRouter } from './clasificacion/router.js';
import { createEnviosRouter } from './envios/router.js';
import { createPerfilRouter } from './perfil/router.js';
import { createDuelosRouter } from './duelos/router.js';
import { createAmistadesRouter } from './amistades/router.js';

export function createApp({ pool, sessionSecret, twoFactorAvailable = true, production = false, origin, authLimit, submissionLimit, avatarLimit, duelLimit, friendshipLimit }) {
  const app = express();
  const allowedOrigins = new Set([origin]);
  if (!production && origin) {
    const localOrigin = new URL(origin);
    // En desarrollo ambas direcciones de bucle local sirven la misma web.
    if (['localhost', '127.0.0.1'].includes(localOrigin.hostname)) {
      localOrigin.hostname = localOrigin.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
      allowedOrigins.add(localOrigin.origin);
    }
  }
  const PgStore = connectPgSimple(session);
  app.disable('x-powered-by');
  if (production) app.set('trust proxy', 1);
  app.use(helmet({ strictTransportSecurity: production ? undefined : false, contentSecurityPolicy: {
    directives: { 'upgrade-insecure-requests': production ? [] : null },
  } }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    // Formularios ajenos no pueden enviar operaciones autenticadas.
    if (req.get('sec-fetch-site') === 'cross-site' || (req.get('origin') && !allowedOrigins.has(req.get('origin')))) {
      return res.status(403).json({ message: 'Origen de la petición no permitido.' });
    }
    if (!req.is('application/json')) return res.status(415).json({ message: 'Envía los datos como JSON.' });
    next();
  });
  // El código puede ocupar 32 KiB; JSON escapa saltos, comillas y tabuladores.
  app.use('/api/envios', express.json({ limit: '256kb' }));
  app.use('/api/duelos', express.json({ limit: '256kb' }));
  // La foto se envía en base64, con un límite específico sin ampliar los formularios.
  app.use('/api/perfil/avatar', express.json({ limit: '3mb' }));
  app.use(express.json({ limit: '16kb' }));
  const store = new PgStore({ pool, tableName: 'sesiones', createTableIfMissing: false });
  const sessionMiddleware = session({
    name: 'leetbattle.sid', secret: sessionSecret, store,
    resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: production, path: '/' },
  });
  app.use('/api', sessionMiddleware);
  app.use('/api', async (req, res, next) => {
    if (!req.session.userId) return next();
    const user = (await pool.query('SELECT version_seguridad FROM public.usuarios WHERE id = $1', [req.session.userId])).rows[0];
    if (!user || user.version_seguridad !== (req.session.securityVersion ?? 0)) {
      await new Promise((resolve, reject) => req.session.regenerate((err) => err ? reject(err) : resolve()));
      if (['/auth/login', '/auth/register', '/auth/logout'].includes(req.path)) return next();
      return res.status(401).json({ message: 'La sesión ha caducado. Inicia sesión de nuevo.' });
    }
    next();
  });
  app.use('/api/auth', createAuthRouter({ pool, sessionSecret, production, limit: authLimit }));
  app.use('/api/perfil', createPerfilRouter({ pool, sessionSecret, twoFactorAvailable, limit: authLimit, avatarLimit }));
  app.use('/api/ejercicios', createEjerciciosRouter({ pool }));
  app.use('/api/clasificacion', createClasificacionRouter({ pool }));
  app.use('/api/envios', createEnviosRouter({ pool, limit: submissionLimit }));
  app.use('/api/duelos', createDuelosRouter({ pool, limit:duelLimit }));
  app.use('/api/amistades', createAmistadesRouter({ pool, limit: friendshipLimit }));
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Ruta no encontrada.' }));

  const frontendPath = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  if (existsSync(frontendPath)) {
    app.use(express.static(frontendPath));
    app.get('/{*path}', (_req, res) => res.sendFile(`${frontendPath}/index.html`));
  }
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Los datos enviados no son válidos.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'El formulario supera el tamaño permitido.' });
    console.error('Error de la API:', error.code || error.name);
    res.status(503).json({ message: 'El servicio no está disponible. Inténtalo de nuevo en unos instantes.' });
  });
  return { app, store, sessionMiddleware, allowedOrigins };
}
