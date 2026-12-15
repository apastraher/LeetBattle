import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { duelRequest } from '../../api/duelos.js';
import { sessionExpiredEvent } from '../../api/http.js';

export default function useDuelExit(duel,onFinished,queue,onQueueCancelled) {
  const navigate=useNavigate();
  const searching=!!queue?.buscando;
  const active=searching||!!duel&&['en_espera','en_curso'].includes(duel.estado);
  const allowed=useRef(false),dialog=useRef(null),logoutAnswer=useRef(null),sending=useRef(false);
  const [request,setRequest]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const allowNavigation=useCallback(()=>{allowed.current=true;},[]);
  useEffect(()=>{allowed.current=false;},[duel?.codigo,queue?.ticket]);
  const blocker=useBlocker(({currentLocation,nextLocation})=>active&&!allowed.current&&currentLocation.pathname!==nextLocation.pathname);
  const open=request!==null||blocker.state==='blocked';
  useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal();else if(!open&&dialog.current?.open)dialog.current.close();},[open]);
  useEffect(()=>{
    window.addEventListener(sessionExpiredEvent,allowNavigation);
    function beforeUnload(event){if(active&&!allowed.current){event.preventDefault();event.returnValue='';}}
    window.addEventListener('beforeunload',beforeUnload);
    return ()=>{window.removeEventListener(sessionExpiredEvent,allowNavigation);window.removeEventListener('beforeunload',beforeUnload);};
  },[active,allowNavigation]);
  useEffect(()=>()=>{logoutAnswer.current?.(false);},[]);
  useEffect(()=>{
    if(!duel||active)return;
    if(blocker.state==='blocked')blocker.proceed();
    if(logoutAnswer.current){logoutAnswer.current(true);logoutAnswer.current=null;}
    setRequest(null);
  },[active,duel?.estado,blocker]);
  function cancel(){
    if(sending.current)return;
    setRequest(null);setError('');
    if(blocker.state==='blocked')blocker.reset();
    logoutAnswer.current?.(false);logoutAnswer.current=null;
  }
  async function confirm(){
    if(sending.current)return;sending.current=true;setBusy(true);setError('');
    try{
      let data;
      try{
        if(searching){
          const state=await duelRequest('/clasificatoria/cancelar',{ticket:queue.ticket});
          if(state.codigo)data=await duelRequest(`/${state.codigo}/abandonar`,{});
          else data={cancelado:true};
          onQueueCancelled?.();
        }else data=await duelRequest(`/${duel.codigo}/abandonar`,{});
      }catch(e){if(e.status!==404)throw e;data={cancelado:true};}
      allowed.current=true;
      if(blocker.state==='blocked')blocker.proceed();
      else if(request==='logout'){logoutAnswer.current?.(true);logoutAnswer.current=null;}
      else if(data.cancelado)navigate('/duelos',{replace:true,state:{notice:'Sala cancelada.'}});
      else onFinished(data.duelo);
      setRequest(null);dialog.current?.close();
    }catch(e){setError(e.message);}finally{sending.current=false;setBusy(false);}
  }
  function beforeLogout(){
    if(!active||allowed.current)return Promise.resolve(true);
    setError('');setRequest('logout');return new Promise(resolve=>{logoutAnswer.current=resolve;});
  }
  const waiting=duel?.estado==='en_espera';
  return {allowNavigation,isConfirming:()=>sending.current,isBlocking:()=>open,beforeLogout,ask:()=>{setError('');setRequest('abandon');},
    confirmation:<dialog ref={dialog} className="recovery-dialog" aria-labelledby="leave-duel-title" onCancel={event=>{event.preventDefault();cancel();}}>
      <h2 id="leave-duel-title">{searching?'¿Cancelar la búsqueda y salir?':waiting?'¿Cancelar la sala y salir?':'¿Abandonar el duelo?'}</h2>
      <p>{searching?'Se cancelará la búsqueda sin perder puntos. Si ya se ha asignado rival, salir contará como rendición.':waiting?'La sala se eliminará y dejará de aceptar jugadores. No se guardará como una partida.':`Si sales, abandonarás la partida y tu rival ganará. ${duel?.modalidad==='clasificatoria'?'Perderás los puntos de una derrota normal.':'Esta partida casual no modifica los puntos.'}`}</p>
      {error&&<p role="alert" className="form-error">{error}</p>}
      <div className="duel-dialog-actions"><button className="secondary-button" disabled={busy} onClick={cancel}>{searching?'Seguir buscando':'Seguir en la sala'}</button><button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy} onClick={confirm}>{busy?'Saliendo…':searching?'Cancelar búsqueda y salir':waiting?'Cancelar sala y salir':'Abandonar y salir'}</button></div>
    </dialog>};
}
