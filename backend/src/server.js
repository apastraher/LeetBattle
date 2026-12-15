import { config } from './config.js';
import { pool } from './db.js';
import { createApp } from './app.js';
import { attachDuelSockets } from './duelos/socket.js';
import { recoverDuelService } from './duelos/service.js';

const { app, store, sessionMiddleware, allowedOrigins } = createApp({ pool, ...config });
await pool.query('SELECT 1 FROM public.sesiones LIMIT 1').catch((error) => {
  console.error('No se puede acceder a PostgreSQL o falta la migración de sesiones. Ejecuta db/migrar.sh.');
  console.error('Código de error:', error.code || error.name);
  process.exit(1);
});
await recoverDuelService(pool);
const server = app.listen(config.port, config.host, () => {
  console.log(`LeetBattle API: http://${config.host}:${config.port}`);
  if (!process.env.SESSION_SECRET) console.log('Sesión de desarrollo: añade SESSION_SECRET al .env para conservarla al reiniciar la API.');
});

const closeSockets=attachDuelSockets(server,{pool,store,sessionMiddleware,allowedOrigins});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  closeSockets();
  server.close(async () => { store.close(); await pool.end(); process.exit(0); });
});
