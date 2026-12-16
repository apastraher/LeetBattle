import { randomBytes } from 'node:crypto';
import { friendship, validId } from '../amistades/service.js';
import { closeOtherRematches, validCode, chooseExercise, fail, lockPlayer, preparationSeconds } from './service.js';

const difficulties = new Map([['facil', 'Fácil'], ['media', 'Media'], ['dificil', 'Difícil']]);

export async function readInvitation(client, id, userId) {
  if (!validId(id)) fail(400, 'La invitación no es válida.');
  const { rows: [invitation] } = await client.query(`SELECT i.*, d.ejercicio_id AS ejercicio_anterior
    FROM public.estado_invitaciones i JOIN public.invitaciones_duelo base ON base.id = i.id
    LEFT JOIN public.duelos d ON d.id = base.duelo_origen_id
    WHERE i.id = $1 AND $2 IN (i.emisor_id, i.destinatario_id)`, [id, userId]);
  if (!invitation) fail(404, 'La invitación ya no está disponible.');
  return invitation;
}

async function availablePlayers(client, userId, otherId) {
  const own = await lockPlayer(client, userId);
  try {
    const other = await lockPlayer(client, otherId);
    return [own, other];
  } catch (error) {
    // No exponer el código de la sala de otro jugador.
    if (error.status === 409) fail(409, 'Tu rival está en otra sala o buscando partida.');
    throw error;
  }
}

async function checkPair(client, userId, otherId) {
  await availablePlayers(client, userId, otherId);
  const { rowCount } = await client.query(`SELECT 1 FROM public.invitaciones_duelo
    WHERE least(emisor_id, destinatario_id) = least($1::bigint, $2::bigint)
      AND greatest(emisor_id, destinatario_id) = greatest($1, $2)
      AND estado = 'pendiente' AND expira_en > clock_timestamp()`, [userId, otherId]);
  if (rowCount) fail(409, 'Ya hay un reto pendiente entre los dos.');
}

export async function challengeFriend(client, userId, { amistadId, dificultad }) {
  if (!difficulties.has(dificultad)) fail(400, 'Elige una dificultad válida.');
  const friend = await friendship(client, amistadId, userId);
  const otherId = friend.solicitante_id === String(userId) ? friend.destinatario_id : friend.solicitante_id;
  await checkPair(client, userId, otherId);
  const { rows: [message] } = await client.query(`INSERT INTO public.mensajes_amigos
    (amistad_id, emisor_id, contenido, clave_cliente) VALUES ($1, $2, $3, gen_random_uuid())
    RETURNING id, emisor_id, contenido, enviado_en, clave_cliente`,
  [amistadId, userId, 'Reto a duelo casual · ' + difficulties.get(dificultad)]);
  const { rows: [invitation] } = await client.query(`INSERT INTO public.invitaciones_duelo
    (mensaje_id, emisor_id, destinatario_id, dificultad) VALUES ($1, $2, $3, $4) RETURNING id`,
  [message.id, userId, otherId, dificultad]);
  return { ...message, invitacion: await readInvitation(client, invitation.id, userId) };
}

export async function respond(client, userId, id, action) {
  const invitation = await readInvitation(client, id, userId);
  const sender = invitation.emisor_id === String(userId);
  const states = new Map([['aceptar', 'aceptada'], ['rechazar', 'rechazada'], ['cancelar', 'cancelada']]);
  if (!states.has(action)) fail(400, 'La acción no es válida.');
  if (sender !== (action === 'cancelar')) fail(403, 'No puedes realizar esa acción.');
  if (invitation.estado !== 'pendiente') fail(409, 'La invitación ya no está pendiente.');

  let duelId = null;
  if (action === 'aceptar') {
    const [guest, host] = await availablePlayers(client, userId, invitation.emisor_id);
    const exercise = await chooseExercise(client, invitation.dificultad, invitation.ejercicio_anterior);
    const code = randomBytes(6).toString('hex').toUpperCase();
    const { rows: [duel] } = await client.query(`INSERT INTO public.duelos(ejercicio_id, codigo, estado, inicio)
      VALUES ($1, $2, 'en_curso', clock_timestamp() + $3 * interval '1 second') RETURNING id`,
    [exercise.id, code, preparationSeconds]);
    duelId = duel.id;
    await client.query(`INSERT INTO public.participantes_duelo(duelo_id, usuario_id, puesto, puntos_antes)
      VALUES ($1, $2, 1, $3), ($1, $4, 2, $5)`, [duelId, invitation.emisor_id, host.puntuacion, userId, guest.puntuacion]);
  }
  // Si el chat se eliminó o se agotó el plazo, la transacción revierte también la sala.
  const { rowCount } = await client.query(`UPDATE public.invitaciones_duelo SET estado = $2, duelo_id = $3, resuelta_en = clock_timestamp()
    WHERE id = $1 AND estado = 'pendiente' AND expira_en > clock_timestamp()`, [id, states.get(action), duelId]);
  if (!rowCount) fail(409, 'La invitación ya no está disponible.');
  if (duelId) await closeOtherRematches(client, duelId);
  return readInvitation(client, id, userId);
}

export async function rematch(client, userId, code) {
  if (!validCode(code)) fail(400, 'Código de partida no válido.');
  const { rows: [game] } = await client.query(`SELECT d.id, d.estado, d.modalidad, e.dificultad, rival.usuario_id
    FROM public.duelos d JOIN public.ejercicios e ON e.id = d.ejercicio_id
    JOIN public.participantes_duelo p ON p.duelo_id = d.id AND p.usuario_id = $1
    JOIN public.participantes_duelo rival ON rival.duelo_id = d.id AND rival.usuario_id <> $1
    WHERE d.codigo = $2`, [userId, code]);
  if (!game) fail(404, 'No se ha encontrado esa partida.');
  if (game.estado !== 'finalizado' || game.modalidad !== 'casual') fail(409, 'Solo hay revancha en duelos casuales finalizados.');
  const rejected = await client.query("SELECT 1 FROM public.invitaciones_duelo WHERE duelo_origen_id = $1 AND estado = 'rechazada' LIMIT 1", [game.id]);
  if (rejected.rowCount) fail(409, 'La revancha de este duelo ya se ha rechazado.');
  await checkPair(client, userId, game.usuario_id);
  const { rows: [invitation] } = await client.query(`INSERT INTO public.invitaciones_duelo
    (duelo_origen_id, emisor_id, destinatario_id, dificultad) VALUES ($1, $2, $3, $4) RETURNING id`,
  [game.id, userId, game.usuario_id, game.dificultad]);
  return readInvitation(client, invitation.id, userId);
}

export async function rematches(pool, userId, origin = null) {
  if (origin !== null && !validCode(origin)) fail(400, 'Código de partida no válido.');
  const { rows } = await pool.query(`SELECT DISTINCT ON (i.duelo_origen_id) i.id, i.emisor_id, i.destinatario_id, i.dificultad, i.expira_en,
    i.estado, i.cierre_automatico,
    statement_timestamp() AS servidor_ahora, u.alias, origen.codigo AS origen, nueva.codigo
    FROM public.invitaciones_duelo i
    JOIN public.duelos origen ON origen.id = i.duelo_origen_id
    JOIN public.usuarios u ON u.id = CASE WHEN i.emisor_id = $1 THEN i.destinatario_id ELSE i.emisor_id END
    LEFT JOIN public.duelos nueva ON nueva.id = i.duelo_id
    WHERE i.duelo_origen_id IS NOT NULL AND (i.emisor_id = $1 OR i.destinatario_id = $1)
      AND ((i.estado = 'pendiente' AND i.expira_en > statement_timestamp()) OR nueva.estado = 'en_curso'
        OR (i.estado IN ('rechazada','cancelada') AND i.resuelta_en > statement_timestamp() - interval '30 seconds')
        OR (i.estado = 'rechazada' AND origen.codigo = $2))
    ORDER BY i.duelo_origen_id, i.id DESC`, [userId, origin]);
  return rows;
}
