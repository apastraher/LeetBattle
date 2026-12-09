export const validCode = code => typeof code === 'string' && /^[A-F0-9]{12}$/.test(code);
export const preparationSeconds = 12;
export function fail(status, message) { throw Object.assign(new Error(message), { status }); }

export async function transaction(pool, action) {
  const client = typeof pool.totalCount === 'number' ? await pool.connect() : pool;
  try {
    await client.query('BEGIN');
    const value = await action(client);
    await client.query('COMMIT');
    return value;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { if (client !== pool) client.release(); }
}

// Una sola actualización decide el resultado, incluso con varias API consultando.
// Un aceptado posterior espera a los envíos anteriores que todavía estén en cola.
export async function settle(pool) {
  await pool.query(`WITH candidatos AS (
    SELECT DISTINCT ON (s.duelo_id) s.duelo_id,s.usuario_id,s.enviado_en,s.id
    FROM public.envios s JOIN public.duelos active ON active.id=s.duelo_id AND active.estado='en_curso'
    WHERE s.veredicto='aceptado' ORDER BY s.duelo_id,s.enviado_en,s.id
  ) UPDATE public.duelos d SET estado='finalizado', ganador_id=c.usuario_id,
      fin=clock_timestamp(), motivo='solucion'
    FROM candidatos c WHERE d.id=c.duelo_id AND d.estado='en_curso'
      AND NOT EXISTS (SELECT 1 FROM public.envios p WHERE p.duelo_id=d.id
        AND p.veredicto='pendiente' AND (p.enviado_en,p.id)<(c.enviado_en,c.id))`);
}

export async function readDuel(pool, code, userId) {
  if (!validCode(code)) fail(400, 'El código de sala debe tener 12 letras o números.');
  // Comprobar pertenencia antes de devolver cualquier dato del rival.
  const { rows: [duel] } = await pool.query(`SELECT d.id,d.codigo,d.estado,d.inicio,d.fin,d.ganador_id,d.motivo,
    CASE WHEN d.inicio IS NOT NULL THEN d.ejercicio_id END AS ejercicio_id,
    clock_timestamp() AS servidor_ahora FROM public.duelos d
    JOIN public.participantes_duelo p ON p.duelo_id=d.id WHERE d.codigo=$1 AND p.usuario_id=$2`, [code,userId]);
  if (!duel) fail(404, 'No se ha encontrado una sala tuya con ese código.');
  const { rows: players } = await pool.query(`WITH puestos AS (
    SELECT id,rank() OVER (ORDER BY puntuacion DESC)::integer AS puesto_global FROM public.usuarios
  ) SELECT p.usuario_id AS id,u.alias,p.puesto,u.puntuacion,u.foto_version,
      r.id AS rango,r.nombre AS rango_nombre,puestos.puesto_global,
      (SELECT count(*)::int FROM public.envios s WHERE s.duelo_id=p.duelo_id AND s.usuario_id=p.usuario_id) AS intentos,
      (SELECT veredicto FROM public.envios s WHERE s.duelo_id=p.duelo_id AND s.usuario_id=p.usuario_id ORDER BY enviado_en DESC,id DESC LIMIT 1) AS ultimo_veredicto
    FROM public.participantes_duelo p JOIN public.usuarios u ON u.id=p.usuario_id
    JOIN puestos ON puestos.id=u.id
    CROSS JOIN LATERAL (SELECT id,nombre FROM public.rangos WHERE puntos_minimos<=u.puntuacion ORDER BY puntos_minimos DESC LIMIT 1) r
    WHERE p.duelo_id=$1 ORDER BY p.puesto`, [duel.id]);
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
  return { ...duel, preparacion_segundos:preparationSeconds, ejercicio:exercise, candidatos:candidates,
    jugadores:players.map(({foto_version,...p})=>({...p,avatarUrl:foto_version?`/api/clasificacion/${p.id}/avatar?v=${foto_version}`:null})),
    actividad:activity, envios:submissions };
}

export async function lockPlayer(client,userId) {
  const { rows:[user] } = await client.query('SELECT puntuacion FROM public.usuarios WHERE id=$1 FOR UPDATE',[userId]);
  if (!user) fail(401,'Inicia sesión de nuevo.');
  const { rows } = await client.query(`SELECT d.codigo FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
    WHERE p.usuario_id=$1 AND d.estado IN ('en_espera','en_curso') LIMIT 1`,[userId]);
  if (rows.length) fail(409,`Ya tienes una sala activa: ${rows[0].codigo}. Vuelve a ella antes de crear o unirte a otra.`);
  return user;
}
