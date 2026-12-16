import { randomBytes } from 'node:crypto';
import { closeOtherRematches, fail, preparationSeconds } from './service.js';
import { ratingRules } from './rating.js';

export const searchRange=seconds=>Math.min(4000,250+Math.floor(Math.max(0,seconds)/15)*250);
export const expandedSearchSeconds=20;

export async function queueState(client,userId,ticket) {
  if(typeof ticket==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ticket)){
    const {rows:[assigned]}=await client.query(`SELECT d.codigo FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
      WHERE p.usuario_id=$1 AND p.ticket_clasificatoria=$2`,[userId,ticket]);
    if(assigned)return {buscando:false,codigo:assigned.codigo};
  }
  const {rows:[duel]}=await client.query(`SELECT d.codigo FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
    WHERE p.usuario_id=$1 AND d.estado IN ('en_espera','en_curso') LIMIT 1`,[userId]);
  if(duel)return {buscando:false,codigo:duel.codigo};
  const {rows:[entry]}=await client.query(`SELECT ticket,creado_en,clock_timestamp() AS servidor_ahora,
    extract(epoch FROM clock_timestamp()-creado_en)::float8 AS espera FROM public.cola_clasificatoria WHERE usuario_id=$1`,[userId]);
  return entry?{buscando:true,ticket:entry.ticket,creado_en:entry.creado_en,servidor_ahora:entry.servidor_ahora,
    margen:searchRange(entry.espera),ampliada:entry.espera>=expandedSearchSeconds,ampliar_tras:expandedSearchSeconds,reglas:ratingRules}:{buscando:false};
}

export async function searchOpponent(client,userId,{start=false,ticket}={}) {
  const state=await queueState(client,userId,ticket);
  if(state.codigo)return state;
  if(!start&&(!state.buscando||ticket!==state.ticket))return {buscando:false};
  const {rows:[user]}=await client.query('SELECT puntuacion FROM public.usuarios WHERE id=$1 FOR UPDATE',[userId]);
  if(start)await client.query(`INSERT INTO public.cola_clasificatoria(usuario_id) VALUES($1)
    ON CONFLICT(usuario_id) DO NOTHING`,[userId]);
  await client.query('UPDATE public.cola_clasificatoria SET ultima_presencia=clock_timestamp() WHERE usuario_id=$1',[userId]);
  const own=await queueState(client,userId);
  const {rows:[rival]}=await client.query(`WITH candidatos AS (
    SELECT q.usuario_id,u.puntuacion,q.creado_en,q.ticket,
      extract(epoch FROM clock_timestamp()-q.creado_en)::float8 AS espera,
      least(4000,250+floor(extract(epoch FROM clock_timestamp()-q.creado_en)/15)*250) AS margen
    FROM public.cola_clasificatoria q JOIN public.usuarios u ON u.id=q.usuario_id
    WHERE q.usuario_id<>$1 AND q.ultima_presencia>=clock_timestamp()-interval '45 seconds'
      AND NOT EXISTS(SELECT 1 FROM public.participantes_duelo p JOIN public.duelos d ON d.id=p.duelo_id
        WHERE p.usuario_id=q.usuario_id AND d.estado IN ('en_espera','en_curso'))
  ) SELECT *,abs(puntuacion-$2)<=least(margen,$3) AS preferido FROM candidatos
    WHERE abs(puntuacion-$2)<=least(margen,$3) OR $4::boolean OR espera>=$5
    ORDER BY preferido DESC,abs(puntuacion-$2),creado_en,usuario_id LIMIT 1`,[userId,user.puntuacion,own.margen,own.ampliada,expandedSearchSeconds]);
  if(!rival)return queueState(client,userId);
  const {rows:[exercise]}=await client.query(`SELECT id FROM public.ejercicios e WHERE evaluacion_habilitada
    AND EXISTS(SELECT 1 FROM public.casos_prueba c WHERE c.ejercicio_id=e.id AND NOT es_ejemplo) ORDER BY random() LIMIT 1`);
  if(!exercise)fail(409,'No hay ejercicios preparados para las clasificatorias.');
  const code=randomBytes(6).toString('hex').toUpperCase();
  const {rows:[duel]}=await client.query(`INSERT INTO public.duelos(ejercicio_id,codigo,modalidad,estado,inicio)
    VALUES($1,$2,'clasificatoria','en_curso',clock_timestamp()+$3*interval '1 second') RETURNING id`,[exercise.id,code,preparationSeconds]);
  await client.query(`INSERT INTO public.participantes_duelo(duelo_id,usuario_id,puesto,puntos_antes,ticket_clasificatoria)
    VALUES($1,$2,1,$3,$6),($1,$4,2,$5,$7)`,[duel.id,userId,user.puntuacion,rival.usuario_id,rival.puntuacion,own.ticket,rival.ticket]);
  await client.query('DELETE FROM public.cola_clasificatoria WHERE usuario_id=ANY($1::bigint[])',[[userId,rival.usuario_id]]);
  await closeOtherRematches(client, duel.id);
  return {buscando:false,codigo:code};
}
