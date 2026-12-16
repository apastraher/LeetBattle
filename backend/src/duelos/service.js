import { ratingChanges, ratingRules } from './rating.js';

export const validCode = code => typeof code === 'string' && /^[A-F0-9]{12}$/.test(code);
export const preparationSeconds = 12;
export function fail(status, message) { throw Object.assign(new Error(message), { status }); }

export async function transaction(pool, action) {
  const client = typeof pool.totalCount === 'number' ? await pool.connect() : pool;
  try {
    await client.query('BEGIN');
    // Las operaciones del pequeño servicio de duelos comparten orden de bloqueo.
    // Incluye cola, altas y cierre para impedir dobles partidas y dobles premios.
    await client.query('SELECT pg_advisory_xact_lock(176215, 3)');
    const value = await action(client);
    await client.query('COMMIT');
    return value;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { if (client !== pool) client.release(); }
}

// Una sola actualización decide el resultado, incluso con varias API consultando.
// Un aceptado posterior espera a los envíos anteriores que todavía estén en cola.
export async function settle(pool) {
  return transaction(pool,settleInTransaction);
}

export async function recoverDuelService(pool) {
  return transaction(pool,async client=>{
    await client.query(`UPDATE public.participantes_duelo p SET ultima_presencia=clock_timestamp()
      FROM public.duelos d WHERE d.id=p.duelo_id AND d.modalidad='clasificatoria' AND d.estado='en_curso'`);
    await client.query('DELETE FROM public.cola_clasificatoria');
  });
}

export async function finishDuel(client,duelId,winnerId,reason) {
  const {rows:[duel]}=await client.query(`UPDATE public.duelos SET estado='finalizado',ganador_id=$2,
    motivo=$3,fin=greatest(inicio,clock_timestamp()) WHERE id=$1 AND estado='en_curso' RETURNING modalidad`,[duelId,winnerId,reason]);
  if(!duel)return;
  const {rows:players}=await client.query('SELECT usuario_id,puntos_antes FROM public.participantes_duelo WHERE duelo_id=$1 ORDER BY puesto',[duelId]);
  if(duel.modalidad==='clasificatoria'){
    for(const change of ratingChanges(players,winnerId,reason)){
      await client.query('UPDATE public.usuarios SET puntuacion=$2 WHERE id=$1',[change.id,change.after]);
      await client.query('UPDATE public.participantes_duelo SET puntos_despues=$3 WHERE duelo_id=$1 AND usuario_id=$2',[duelId,change.id,change.after]);
    }
    await client.query('UPDATE public.duelos SET puntuado_en=clock_timestamp() WHERE id=$1',[duelId]);
  }else await client.query('UPDATE public.participantes_duelo SET puntos_despues=puntos_antes WHERE duelo_id=$1',[duelId]);
}

export async function settleInTransaction(client) {
  const {rows:solved}=await client.query(`WITH candidatos AS (
    SELECT DISTINCT ON (s.duelo_id) s.duelo_id,s.usuario_id,s.enviado_en,s.id
    FROM public.envios s JOIN public.duelos active ON active.id=s.duelo_id AND active.estado='en_curso'
    WHERE s.veredicto='aceptado' ORDER BY s.duelo_id,s.enviado_en,s.id
  ) SELECT d.id,c.usuario_id FROM public.duelos d JOIN candidatos c ON d.id=c.duelo_id
    WHERE d.estado='en_curso'
      AND NOT EXISTS (SELECT 1 FROM public.envios p WHERE p.duelo_id=d.id
        AND p.veredicto='pendiente' AND (p.enviado_en,p.id)<(c.enviado_en,c.id))`);
  for(const duel of solved)await finishDuel(client,duel.id,duel.usuario_id,'solucion');
  const {rows:expired}=await client.query(`SELECT d.id,
    array_agg(p.ultima_presencia<clock_timestamp()-$1*interval '1 second' ORDER BY p.puesto) AS ausentes
    FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
    WHERE d.estado='en_curso' AND d.modalidad='clasificatoria'
    GROUP BY d.id HAVING bool_or(p.ultima_presencia<clock_timestamp()-$1*interval '1 second')`,[ratingRules.segundosReconexion]);
  for(const duel of expired){
    // No se premia a un rival también desconectado (sin señal en los últimos 20 s).
    const {rows:online}=await client.query(`SELECT usuario_id FROM public.participantes_duelo
      WHERE duelo_id=$1 AND ultima_presencia>=clock_timestamp()-interval '20 seconds'`,[duel.id]);
    if(online.length===1)await finishDuel(client,duel.id,online[0].usuario_id,'desconexion');
    else if(duel.ausentes.every(Boolean))await finishDuel(client,duel.id,null,'doble_desconexion');
  }
  await client.query("DELETE FROM public.cola_clasificatoria WHERE ultima_presencia<clock_timestamp()-interval '45 seconds'");
}

export async function readDuel(pool, code, userId) {
  if (!validCode(code)) fail(400, 'El código de sala debe tener 12 letras o números.');
  // Comprobar pertenencia antes de devolver cualquier dato del rival.
  const { rows: [duel] } = await pool.query(`SELECT d.id,d.codigo,d.estado,d.inicio,d.fin,d.ganador_id,d.motivo,d.modalidad,d.puntuado_en,
    CASE WHEN d.inicio IS NOT NULL THEN d.ejercicio_id END AS ejercicio_id,
    clock_timestamp() AS servidor_ahora FROM public.duelos d
    JOIN public.participantes_duelo p ON p.duelo_id=d.id WHERE d.codigo=$1 AND p.usuario_id=$2`, [code,userId]);
  if (!duel) fail(404, 'No se ha encontrado una sala tuya con ese código.');
  const { rows: players } = await pool.query(`WITH puestos AS (
    SELECT id,rank() OVER (ORDER BY puntuacion DESC)::integer AS puesto_global FROM public.usuarios
  ) SELECT p.usuario_id AS id,u.alias,p.puesto,u.puntuacion,u.foto_version,p.puntos_antes,p.puntos_despues,
      p.ultima_presencia + $2*interval '1 second' AS reconectar_antes,
      p.ultima_presencia>=clock_timestamp()-interval '20 seconds' AS conectado,
      r.id AS rango,r.nombre AS rango_nombre,puestos.puesto_global,
      (SELECT count(*)::int FROM public.envios s WHERE s.duelo_id=p.duelo_id AND s.usuario_id=p.usuario_id) AS intentos,
      (SELECT veredicto FROM public.envios s WHERE s.duelo_id=p.duelo_id AND s.usuario_id=p.usuario_id ORDER BY enviado_en DESC,id DESC LIMIT 1) AS ultimo_veredicto
    FROM public.participantes_duelo p JOIN public.usuarios u ON u.id=p.usuario_id
    JOIN puestos ON puestos.id=u.id
    CROSS JOIN LATERAL (SELECT id,nombre FROM public.rangos WHERE puntos_minimos<=u.puntuacion ORDER BY puntos_minimos DESC LIMIT 1) r
    WHERE p.duelo_id=$1 ORDER BY p.puesto`, [duel.id,ratingRules.segundosReconexion]);
  const { rows: submissions } = await pool.query(`SELECT id,ejercicio_id,lenguaje,enviado_en,veredicto,mensaje,diagnostico,evaluado_en
    FROM public.envios WHERE duelo_id=$1 AND usuario_id=$2 ORDER BY enviado_en DESC,id DESC LIMIT 20`,[duel.id,userId]);
  const {rows:activity}=await pool.query(`SELECT id,usuario_id,enviado_en,veredicto,evaluado_en FROM public.envios
    WHERE duelo_id=$1 ORDER BY enviado_en DESC,id DESC LIMIT 50`,[duel.id]);
  let exercise=null,candidates=[];
  if(duel.ejercicio_id){
    exercise=(await pool.query('SELECT id,titulo,dificultad FROM public.ejercicios WHERE id=$1',[duel.ejercicio_id])).rows[0];
    candidates=(await pool.query(`SELECT id,titulo FROM public.ejercicios e WHERE dificultad=$1 AND evaluacion_habilitada
      AND EXISTS(SELECT 1 FROM public.casos_prueba c WHERE c.ejercicio_id=e.id AND NOT es_ejemplo) ORDER BY e.id`,[exercise.dificultad])).rows;
  }
  return { ...duel, reglas_puntuacion:ratingRules, preparacion_segundos:preparationSeconds, ejercicio:exercise, candidatos:candidates,
    jugadores:players.map(({foto_version,...p})=>({...p,avatarUrl:foto_version?`/api/clasificacion/${p.id}/avatar?v=${foto_version}`:null})),
    actividad:activity, envios:submissions };
}

export async function lockPlayer(client,userId) {
  const { rows:[user] } = await client.query('SELECT puntuacion FROM public.usuarios WHERE id=$1 FOR UPDATE',[userId]);
  if (!user) fail(401,'Inicia sesión de nuevo.');
  const { rows } = await client.query(`SELECT d.codigo FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
    WHERE p.usuario_id=$1 AND d.estado IN ('en_espera','en_curso') LIMIT 1`,[userId]);
  if (rows.length) fail(409,`Ya tienes una sala activa: ${rows[0].codigo}. Vuelve a ella antes de crear o unirte a otra.`);
  const queued=await client.query('SELECT 1 FROM public.cola_clasificatoria WHERE usuario_id=$1',[userId]);
  if(queued.rows.length)fail(409,'Cancela la búsqueda clasificatoria antes de entrar en una sala casual.');
  return user;
}

export async function chooseExercise(client, difficulty, previous = null) {
  const {rows:[exercise]}=await client.query(`SELECT id FROM public.ejercicios e WHERE evaluacion_habilitada AND dificultad=$1
    AND EXISTS(SELECT 1 FROM public.casos_prueba c WHERE c.ejercicio_id=e.id AND NOT es_ejemplo) ORDER BY (e.id = $2::bigint), random() LIMIT 1`,[difficulty, previous]);
  if(!exercise) fail(409,'No hay ejercicios preparados con esa dificultad.');
  return exercise;
}

// Se llama dentro de la transacción que inicia una partida, después de aceptar su invitación.
export async function closeOtherRematches(client, duelId) {
  await client.query(`UPDATE public.invitaciones_duelo i
    SET estado = 'cancelada', resuelta_en = clock_timestamp(), cierre_automatico = true
    WHERE duelo_origen_id IS NOT NULL AND estado = 'pendiente' AND expira_en > clock_timestamp()
      AND EXISTS (SELECT 1 FROM public.participantes_duelo p
        WHERE p.duelo_id = $1 AND p.usuario_id IN (i.emisor_id, i.destinatario_id))`, [duelId]);
}
