import { useEffect, useRef, useState } from 'react';
import { duelRequest } from '../../api/duelos.js';

export default function RankedSearch({queue,onState,disabled}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now());
  const sending=useRef(false),stateCallback=useRef(onState);
  stateCallback.current=onState;
  useEffect(()=>{
    if(!queue?.ticket)return;
    let active=true,timer;const controller=new AbortController();
    async function poll(){
      try{const state=await duelRequest('/clasificatoria/presencia',{ticket:queue.ticket},controller.signal);
        if(active){stateCallback.current(state);setError('');}}
      catch(e){if(active)setError(e.message);}
      finally{if(active)timer=setTimeout(poll,5000);}
    }
    timer=setTimeout(poll,5000);
    const clockTimer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>{active=false;controller.abort();clearTimeout(timer);clearInterval(clockTimer);};
  },[queue?.ticket]);
  const [clock,setClock]=useState({server:Date.now(),local:Date.now()});
  useEffect(()=>{if(queue?.servidor_ahora)setClock({server:Date.parse(queue.servidor_ahora),local:Date.now()});},[queue?.servidor_ahora]);
  const seconds=queue?.creado_en?Math.max(0,Math.floor((clock.server+now-clock.local-Date.parse(queue.creado_en))/1000)):0;
  async function action(path){
    if(sending.current)return;sending.current=true;setBusy(true);setError('');
    try{onState(await duelRequest(`/clasificatoria/${path}`,{ticket:queue?.ticket}));}catch(e){setError(e.message);}finally{sending.current=false;setBusy(false);}
  }
  return <section className="workspace-panel duel-card ranked-search" aria-labelledby="ranked-title">
    <div><h2 id="ranked-title">Partida clasificatoria</h2>
      <p>Con puntos · Sin límite de tiempo</p></div>
    <div className="ranked-search-actions">
      {queue?.buscando?<><p role="status">Buscando rival…</p><p role="timer" aria-label="Tiempo en búsqueda">{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</p>
        <button className="secondary-button" disabled={busy} onClick={()=>action('cancelar')}>{busy?'Cancelando…':'Cancelar búsqueda'}</button></>:
        <button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy||disabled} onClick={()=>action('buscar')}>{busy?'Buscando…':'Buscar rival'}</button>}
      {error&&<p role="alert" className="form-error">{error}</p>}
    </div>
  </section>;
}
