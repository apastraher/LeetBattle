import { WebSocketServer } from 'ws';
import { ServerResponse } from 'node:http';
import { readDuel, settle, validCode, recoverDuelService } from './service.js';

export function attachDuelSockets(server,{pool,store,sessionMiddleware,allowedOrigins}) {
  const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    socket.on('error',()=>{});
    const match=/^\/api\/duelos\/([A-F0-9]{12})\/events$/.exec(req.url||'');
    if(!match||!validCode(match[1])||!allowedOrigins.has(req.headers.origin))return socket.destroy();
    sessionMiddleware(req,new ServerResponse(req),async(error)=>{
      try {
        if(error||!req.session?.userId) return socket.destroy();
        await readDuel(pool,match[1],req.session.userId);
        if([...wss.clients].filter(c=>c.userId===req.session.userId).length>=5)return socket.destroy();
        wss.handleUpgrade(req,socket,head,ws=>{
          ws.userId=req.session.userId; ws.code=match[1];ws.sessionId=req.sessionID;
          ws.version=req.session.securityVersion??0;ws.alive=true;ws.lastPong=Date.now();
          ws.on('error',()=>{}); ws.on('pong',()=>{ws.alive=true;ws.lastPong=Date.now();});
          // Solo servidor → navegador. Todas las operaciones pasan por la API validada.
          ws.on('message',()=>ws.close(1008,'Usa la API HTTP.'));
        });
      }catch{socket.destroy();}
    });
  });
  let busy=false,recovering=false,lastTick=Date.now();
  const timer=setInterval(async()=>{
    if(busy)return;
    busy=true;
    try{
      // Tras una caída de la API todos reciben de nuevo el plazo de reconexión.
      // Un fallo del servidor no debe producir derrotas por desconexión.
      if(recovering||Date.now()-lastTick>15000)await recoverDuelService(pool);
      recovering=false;lastTick=Date.now();
      await settle(pool);
      for(const ws of wss.clients){
        try{
          const session=await new Promise((resolve,reject)=>store.get(ws.sessionId,(error,value)=>error?reject(error):resolve(value)));
          const {rows:[user]}=await pool.query('SELECT version_seguridad FROM public.usuarios WHERE id=$1',[ws.userId]);
          if(!session||session.userId!==ws.userId||!user||user.version_seguridad!==ws.version){ws.close(1008,'Sesión caducada.');continue;}
          if(ws.readyState===1&&Date.now()-ws.lastPong<15000)await pool.query(`UPDATE public.participantes_duelo p
            SET ultima_presencia=clock_timestamp() FROM public.duelos d WHERE d.id=p.duelo_id AND d.codigo=$1
            AND d.estado='en_curso' AND p.usuario_id=$2 AND p.ultima_presencia<clock_timestamp()-interval '5 seconds'`,[ws.code,ws.userId]);
          if(ws.readyState===1)ws.send(JSON.stringify({duelo:await readDuel(pool,ws.code,ws.userId)}));
        }catch(error){
          if(error.status===404&&ws.readyState===1){ws.send(JSON.stringify({cancelado:true,codigo:ws.code}));ws.close(1000,'Sala cancelada.');}
          else ws.close(1011,'No se puede actualizar la partida.');
        }
      }
    }catch{recovering=true;for(const ws of wss.clients)ws.close(1011,'Servicio temporalmente no disponible.');}finally{busy=false;}
  },1000);
  timer.unref();
  const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;ws.ping();}},10000);
  heartbeat.unref();
  return ()=>{clearInterval(timer);clearInterval(heartbeat);for(const ws of wss.clients)ws.terminate();wss.close();};
}
