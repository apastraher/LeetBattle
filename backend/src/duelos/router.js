import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { sourceBytes } from '../envios/router.js';
import { history } from './history.js';
import { rematch, rematches, challengeFriend, readInvitation, respond } from './invitations.js';
import { closeOtherRematches, chooseExercise, transaction, settle, settleInTransaction, readDuel, lockPlayer, validCode, fail, preparationSeconds, finishDuel } from './service.js';
import { queueState, searchOpponent } from './matchmaking.js';

export function createDuelosRouter({ pool, limit=20 }) {
  const router=Router();
  router.use((req,res,next)=> req.session.userId ? next() : res.status(401).json({message:'Inicia sesión para participar en duelos.'}));
  const limiter=rateLimit({windowMs:60000,limit,standardHeaders:'draft-8',legacyHeaders:false,
    message:{message:'Has realizado muchas acciones. Espera un minuto e inténtalo de nuevo.'}});
  router.get('/invitaciones/:id', async (req, res) => {
    res.json({ invitacion: await readInvitation(pool, req.params.id, req.session.userId) });
  });
  router.get('/revanchas', async (req, res) => {
    res.json({ revanchas: await rematches(pool, req.session.userId, req.query.origen) });
  });
  router.use(async (_req,_res,next)=>{await settle(pool);next();});
  router.get('/historial', async (req, res) => {
    res.json(await history(pool, req.session.userId, req.query));
  });
  router.post('/:code/revancha', limiter, async (req, res) => {
    const invitacion = await transaction(pool, client => rematch(client, req.session.userId, req.params.code));
    res.status(201).json({ invitacion });
  });
  router.post('/invitaciones', limiter, async (req, res) => {
    const mensaje = await transaction(pool, client => challengeFriend(client, req.session.userId, req.body || {}));
    res.status(201).json({ mensaje });
  });
  router.post('/invitaciones/:id/:accion', limiter, async (req, res) => {
    const invitacion = await transaction(pool, client => respond(client, req.session.userId, req.params.id, req.params.accion));
    res.json({ invitacion });
  });
  router.get('/',async(req,res)=>{
    const {rows}=await pool.query(`SELECT d.codigo,d.estado,d.modalidad FROM public.duelos d JOIN public.participantes_duelo p ON p.duelo_id=d.id
      WHERE p.usuario_id=$1 AND d.codigo IS NOT NULL AND d.estado<>'cancelado' ORDER BY d.id DESC LIMIT 10`,[req.session.userId]);
    res.json({salas:rows,clasificatoria:await queueState(pool,req.session.userId)});
  });
  const searchLimiter=rateLimit({windowMs:60000,limit:60,standardHeaders:'draft-8',legacyHeaders:false,
    message:{message:'Espera unos segundos antes de volver a buscar.'}});
  router.post('/clasificatoria/buscar',searchLimiter,async(req,res)=>{
    res.json(await transaction(pool,client=>searchOpponent(client,req.session.userId,{start:true})));
  });
  router.post('/clasificatoria/presencia',searchLimiter,async(req,res)=>{
    res.json(await transaction(pool,client=>searchOpponent(client,req.session.userId,{ticket:req.body?.ticket})));
  });
  router.post('/clasificatoria/cancelar',async(req,res)=>{
    res.json(await transaction(pool,async client=>{
      await client.query('DELETE FROM public.cola_clasificatoria WHERE usuario_id=$1 AND ($2::text IS NULL OR ticket::text=$2)',[req.session.userId,typeof req.body?.ticket==='string'?req.body.ticket:null]);
      return queueState(client,req.session.userId,req.body?.ticket);
    }));
  });
  router.post('/',limiter,async(req,res)=>{
    const difficulty=req.body?.dificultad||'facil';
    if(!['facil','media','dificil'].includes(difficulty)) fail(400,'Elige una dificultad válida.');
    const code=await transaction(pool,async client=>{
      const user=await lockPlayer(client,req.session.userId);
      const exercise = await chooseExercise(client, difficulty);
      const code=randomBytes(6).toString('hex').toUpperCase();
      const {rows:[duel]}=await client.query('INSERT INTO public.duelos(ejercicio_id,codigo) VALUES($1,$2) RETURNING id',[exercise.id,code]);
      await client.query('INSERT INTO public.participantes_duelo(duelo_id,usuario_id,puesto,puntos_antes) VALUES($1,$2,1,$3)',[duel.id,req.session.userId,user.puntuacion]);
      return code;
    });
    res.status(201).json({duelo:await readDuel(pool,code,req.session.userId)});
  });
  router.post('/unirse',limiter,async(req,res)=>{
    const code=typeof req.body?.codigo==='string'?req.body.codigo.trim().toUpperCase():'';
    if(!validCode(code)) fail(400,'Introduce el código de 12 caracteres de la sala.');
    await transaction(pool,async client=>{
      const user=await lockPlayer(client,req.session.userId);
      const {rows:[duel]}=await client.query('SELECT id,estado,modalidad FROM public.duelos WHERE codigo=$1 FOR UPDATE',[code]);
      if(!duel) fail(404,'No existe una sala con ese código.');
      if(duel.modalidad!=='casual')fail(403,'Las partidas clasificatorias solo se asignan desde el buscador.');
      if(duel.estado!=='en_espera') fail(409,'La sala ya ha empezado o ha terminado.');
      await client.query('INSERT INTO public.participantes_duelo(duelo_id,usuario_id,puesto,puntos_antes) VALUES($1,$2,2,$3)',[duel.id,req.session.userId,user.puntuacion]);
      await client.query("UPDATE public.duelos SET estado='en_curso',inicio=clock_timestamp()+$2*interval '1 second' WHERE id=$1",[duel.id,preparationSeconds]);
      await closeOtherRematches(client, duel.id);
    });
    res.json({duelo:await readDuel(pool,code,req.session.userId)});
  });
  router.get('/:code',async(req,res)=>res.json({duelo:await readDuel(pool,req.params.code,req.session.userId)}));
  router.post('/:code/presencia',async(req,res)=>{
    await transaction(pool,async client=>{
      const duel=await readDuel(client,req.params.code,req.session.userId);
      if(duel.estado==='en_curso')await client.query(`UPDATE public.participantes_duelo SET ultima_presencia=clock_timestamp()
        WHERE duelo_id=$1 AND usuario_id=$2`,[duel.id,req.session.userId]);
    });
    res.json({duelo:await readDuel(pool,req.params.code,req.session.userId)});
  });
  router.post('/:code/envios',limiter,async(req,res)=>{
    const {codigo,lenguaje}=req.body||{};
    if(lenguaje!=='java'||typeof codigo!=='string'||!codigo.trim()||codigo.includes('\0')||Buffer.byteLength(codigo)>sourceBytes) fail(400,'Envía una solución Java de hasta 32 KiB, sin caracteres nulos.');
    const submission=await transaction(pool,async client=>{
      const duel=await readDuel(client,req.params.code,req.session.userId);
      const {rows:[state]}=await client.query('SELECT estado,inicio,clock_timestamp() AS ahora FROM public.duelos WHERE id=$1 FOR UPDATE',[duel.id]);
      if(!state||state.estado!=='en_curso'||state.ahora<state.inicio) fail(409,'Espera al inicio de la partida. Solo se puede enviar mientras esté en curso.');
      const {rows}=await client.query(`INSERT INTO public.envios(usuario_id,ejercicio_id,duelo_id,codigo,lenguaje,enviado_en)
        VALUES($1,$2,$3,$4,'java',clock_timestamp()) ON CONFLICT(duelo_id,usuario_id) WHERE duelo_id IS NOT NULL AND veredicto='pendiente'
        DO NOTHING RETURNING id`,[req.session.userId,duel.ejercicio_id,duel.id,codigo]);
      if(!rows.length) fail(409,'Ya tienes un envío de este duelo en cola. Espera su resultado.');
      return rows[0];
    });
    res.status(202).json({envio:submission});
  });
  router.post('/:code/abandonar',limiter,async(req,res)=>{
    const result=await transaction(pool,async client=>{
      await settleInTransaction(client);
      const duel=await readDuel(client,req.params.code,req.session.userId);
      const {rows:[state]}=await client.query('SELECT estado FROM public.duelos WHERE id=$1 FOR UPDATE',[duel.id]);
      if(!state)return {cancelado:true,codigo:duel.codigo};
      if(!['en_espera','en_curso'].includes(state.estado))return;
      if(state.estado==='en_espera'){
        // Una invitación cancelada sin partida ni envíos no forma parte del historial.
        await client.query('DELETE FROM public.participantes_duelo WHERE duelo_id=$1',[duel.id]);
        await client.query('DELETE FROM public.duelos WHERE id=$1',[duel.id]);
        return {cancelado:true,codigo:duel.codigo};
      }
      const {rows:[rival]}=await client.query('SELECT usuario_id AS id FROM public.participantes_duelo WHERE duelo_id=$1 AND usuario_id<>$2',[duel.id,req.session.userId]);
      await finishDuel(client,duel.id,rival.id,'abandono');
    });
    res.json(result||{duelo:await readDuel(pool,req.params.code,req.session.userId)});
  });
  router.use((error,_req,res,next)=>error.status?res.status(error.status).json({message:error.message}):next(error));
  return router;
}
