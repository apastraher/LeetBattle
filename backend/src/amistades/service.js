export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function validId(value) {
  return typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}

export async function transaction(pool, operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export async function friendship(client, id, userId, accepted = true, lock = 'UPDATE') {
  if (!validId(id)) fail(400, 'La amistad no es válida.');
  const { rows: [friend] } = await client.query(`SELECT * FROM public.amistades
    WHERE id = $1 AND (solicitante_id = $2 OR destinatario_id = $2) FOR ${lock}`, [id, userId]);
  if (!friend) fail(404, 'La amistad ya no está disponible.');
  if (accepted && friend.estado !== 'aceptada') fail(403, 'Acepta la solicitud para abrir el chat.');
  return friend;
}

export function publicPlayer({ foto_version, ...player }) {
  return { ...player, avatarUrl: foto_version ? `/api/clasificacion/${player.id}/avatar?v=${foto_version}` : null };
}
