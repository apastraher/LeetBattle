import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { fail, validId, transaction, friendship, publicPlayer } from './service.js';

export function createAmistadesRouter({ pool, limit = 60 }) {
  const router = Router();
  router.use((req, res, next) => req.session.userId ? next() : res.status(401).json({ message: 'Inicia sesión para ver tus amigos.' }));
  const limiter = rateLimit({ windowMs: 60000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    keyGenerator: req => String(req.session.userId), message: { message: 'Espera un minuto antes de volver a intentarlo.' } });
  router.use((req, res, next) => ['GET', 'HEAD'].includes(req.method) ? next() : limiter(req, res, next));

  router.get('/resumen', async (req, res) => {
    const { rows: [result] } = await pool.query(`SELECT
      (SELECT count(*)::integer FROM public.amistades WHERE destinatario_id = $1 AND estado = 'pendiente') AS solicitudes,
      (SELECT count(*)::integer FROM public.amistades a JOIN public.mensajes_amigos m ON m.amistad_id = a.id
        WHERE a.estado = 'aceptada' AND (a.solicitante_id = $1 OR a.destinatario_id = $1) AND m.emisor_id <> $1
        AND m.id > CASE WHEN a.solicitante_id = $1 THEN a.leido_solicitante ELSE a.leido_destinatario END) AS mensajes`, [req.session.userId]);
    res.json(result);
  });

  router.get('/usuarios', async (req, res) => {
    const { q } = req.query;
    if (typeof q !== 'string' || q.trim().length < 2 || q.length > 64 || q.includes('\0')) fail(400, 'Introduce entre 2 y 64 caracteres.');
    const { rows } = await pool.query(`SELECT u.id::text, u.alias, u.puntuacion, u.foto_version,
      a.id::text AS amistad_id, a.estado, (a.solicitante_id = $1) AS enviada
      FROM public.usuarios u LEFT JOIN public.amistades a
        ON (a.solicitante_id = $1 AND a.destinatario_id = u.id) OR (a.destinatario_id = $1 AND a.solicitante_id = u.id)
      WHERE u.id <> $1 AND strpos(lower(u.alias), lower($2)) > 0
      ORDER BY (lower(u.alias) = lower($2)) DESC, lower(u.alias), u.id LIMIT 20`, [req.session.userId, q.trim()]);
    res.json({ usuarios: rows.map(publicPlayer) });
  });

  router.get('/', async (req, res) => {
    const { rows } = await pool.query(`SELECT a.id::text AS amistad_id, a.estado, a.creada_en,
      (a.solicitante_id = $1) AS enviada, u.id::text, u.alias, u.puntuacion, u.foto_version,
      (SELECT count(*)::integer FROM public.mensajes_amigos m WHERE m.amistad_id = a.id AND m.emisor_id <> $1
        AND m.id > CASE WHEN a.solicitante_id = $1 THEN a.leido_solicitante ELSE a.leido_destinatario END) AS sin_leer,
      (SELECT max(m.enviado_en) FROM public.mensajes_amigos m WHERE m.amistad_id = a.id) AS ultimo_mensaje,
      EXISTS (SELECT 1 FROM public.reportes_chat r WHERE r.amistad_id = a.id AND r.denunciante_id = $1) AS reportado
      FROM public.amistades a JOIN public.usuarios u
        ON u.id = CASE WHEN a.solicitante_id = $1 THEN a.destinatario_id ELSE a.solicitante_id END
      WHERE a.solicitante_id = $1 OR a.destinatario_id = $1
      ORDER BY ultimo_mensaje DESC NULLS LAST, lower(u.alias), a.id`, [req.session.userId]);
    res.json({ amistades: rows.map(publicPlayer) });
  });

  router.post('/', async (req, res) => {
    const { usuarioId } = req.body || {};
    if (!validId(usuarioId) || usuarioId === String(req.session.userId)) fail(400, 'Elige otro usuario.');
    const { rows: [user] } = await pool.query('SELECT id FROM public.usuarios WHERE id = $1', [usuarioId]);
    if (!user) fail(404, 'El usuario ya no está disponible.');
    const { rows: [friend] } = await pool.query(`INSERT INTO public.amistades (solicitante_id, destinatario_id)
      VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id::text`, [req.session.userId, usuarioId]);
    if (!friend) fail(409, 'Ya existe una amistad o solicitud con este usuario.');
    res.status(201).json({ amistadId: friend.id });
  });

  router.post('/:id/aceptar', async (req, res) => {
    await transaction(pool, async client => {
      const friend = await friendship(client, req.params.id, req.session.userId, false);
      if (String(friend.destinatario_id) !== String(req.session.userId)) fail(403, 'Solo el destinatario puede aceptar la solicitud.');
      await client.query("UPDATE public.amistades SET estado = 'aceptada' WHERE id = $1", [friend.id]);
    });
    res.json({ ok: true });
  });

  router.delete('/:id', async (req, res) => {
    await transaction(pool, async client => {
      const friend = await friendship(client, req.params.id, req.session.userId, false);
      await client.query('DELETE FROM public.amistades WHERE id = $1', [friend.id]);
    });
    res.json({ ok: true });
  });

  router.get('/:id/mensajes', async (req, res) => {
    const { antes, despues } = req.query;
    if (Object.keys(req.query).some(key => !['antes', 'despues'].includes(key))
      || (antes !== undefined && !validId(antes)) || (despues !== undefined && !validId(despues)) || (antes && despues)) fail(400, 'La página de mensajes no es válida.');
    const result = await transaction(pool, async client => {
      await friendship(client, req.params.id, req.session.userId, true, 'SHARE');
      const { rows } = await client.query(`SELECT m.id::text, m.emisor_id::text, m.contenido, m.enviado_en, m.clave_cliente,
          CASE WHEN i.id IS NOT NULL THEN to_jsonb(i) || jsonb_build_object(
            'id', i.id::text, 'mensaje_id', i.mensaje_id::text, 'emisor_id', i.emisor_id::text,
            'destinatario_id', i.destinatario_id::text) END AS invitacion
        FROM public.mensajes_amigos m LEFT JOIN public.estado_invitaciones i ON i.mensaje_id = m.id
        WHERE m.amistad_id = $1
        AND ($2::bigint IS NULL OR m.id < $2) AND ($3::bigint IS NULL OR m.id > $3)
        ORDER BY m.id ${despues ? 'ASC' : 'DESC'} LIMIT 51`, [req.params.id, antes || null, despues || null]);
      return { mensajes: despues ? rows.slice(0, 50) : rows.slice(0, 50).reverse(), hayMas: rows.length > 50 };
    });
    res.json(result);
  });

  router.post('/:id/mensajes', async (req, res) => {
    const { contenido, claveCliente } = req.body || {};
    if (typeof contenido !== 'string' || !contenido.trim() || [...contenido.trim()].length > 2000 || contenido.includes('\0')
      || typeof claveCliente !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(claveCliente)) fail(400, 'Escribe un mensaje de hasta 2000 caracteres.');
    const message = await transaction(pool, async client => {
      await friendship(client, req.params.id, req.session.userId);
      const { rows: [message] } = await client.query(`INSERT INTO public.mensajes_amigos (amistad_id, emisor_id, contenido, clave_cliente)
        VALUES ($1, $2, $3, $4) ON CONFLICT (amistad_id, emisor_id, clave_cliente)
        DO UPDATE SET clave_cliente = EXCLUDED.clave_cliente
        RETURNING id::text, emisor_id::text, contenido, enviado_en, clave_cliente`, [req.params.id, req.session.userId, contenido.trim(), claveCliente]);
      return message;
    });
    res.status(201).json({ mensaje: message });
  });

  router.post('/:id/reportar', async (req, res) => {
    const { motivo, detalles = '' } = req.body || {};
    if (!['acoso', 'spam', 'contenido_inapropiado', 'otro'].includes(motivo)
      || typeof detalles !== 'string' || [...detalles].length > 1000 || detalles.includes('\0')) fail(400, 'Elige un motivo y escribe hasta 1000 caracteres de detalle.');
    await transaction(pool, async client => {
      const friend = await friendship(client, req.params.id, req.session.userId);
      const otherId = String(friend.solicitante_id) === String(req.session.userId) ? friend.destinatario_id : friend.solicitante_id;
      const { rows: messages } = await client.query(`SELECT m.id::text, m.emisor_id::text, m.contenido, m.enviado_en
        FROM public.mensajes_amigos m WHERE m.amistad_id = $1 ORDER BY m.id DESC LIMIT 50`, [friend.id]);
      if (!messages.length) fail(400, 'La conversación no tiene mensajes.');
      const { rows: [report] } = await client.query(`INSERT INTO public.reportes_chat
        (denunciante_id, denunciado_id, amistad_id, alias_denunciante, alias_denunciado, motivo, detalles, mensajes)
        SELECT $1, $2, $3, denunciante.alias, denunciado.alias, $4, $5, $6::jsonb
        FROM public.usuarios denunciante CROSS JOIN public.usuarios denunciado WHERE denunciante.id = $1 AND denunciado.id = $2
        ON CONFLICT (denunciante_id, amistad_id) DO NOTHING RETURNING id`,
      [req.session.userId, otherId, friend.id, motivo, detalles.trim(), JSON.stringify(messages.reverse())]);
      if (!report) fail(409, 'Ya has reportado esta conversación.');
    });
    res.status(201).json({ ok: true });
  });

  router.post('/:id/leidos', async (req, res) => {
    const { hasta } = req.body || {};
    if (!validId(hasta)) fail(400, 'El mensaje no es válido.');
    await transaction(pool, async client => {
      const friend = await friendship(client, req.params.id, req.session.userId);
      const { rows: [message] } = await client.query('SELECT id FROM public.mensajes_amigos WHERE amistad_id = $1 AND id = $2', [friend.id, hasta]);
      if (!message) fail(400, 'El mensaje no pertenece a esta conversación.');
      const column = String(friend.solicitante_id) === String(req.session.userId) ? 'leido_solicitante' : 'leido_destinatario';
      await client.query(`UPDATE public.amistades SET ${column} = greatest(${column}, $2::bigint) WHERE id = $1`, [friend.id, hasta]);
    });
    res.json({ ok: true });
  });

  router.use((error, _req, res, next) => error.status ? res.status(error.status).json({ message: error.message }) : next(error));
  return router;
}
