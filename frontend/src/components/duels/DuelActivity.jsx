import { useEffect, useRef, useState } from 'react';
import DuelPlayer from './DuelPlayer.jsx';
import { verdictLabels } from '../SubmissionResult.jsx';

const time=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
export default function DuelActivity({duel,user,connected,rivalNotifications=true}) {
  const seen=useRef(new Map());
  const initialized=useRef(false);
  const [notice,setNotice]=useState(null);
  const [expanded,setExpanded]=useState(false);
  const activity=duel.actividad||[];
  function author(item){return item.usuario_id===String(user.id)?'Tú':duel.jugadores.find(p=>p.id===item.usuario_id)?.alias||'Tu rival';}
  useEffect(()=>{
    if(!initialized.current&&duel.estado==='en_curso'&&!activity.length)setNotice({id:'inicio',text:'El duelo ha comenzado.'});
    let latest;
    for(const item of [...activity].reverse()){
      if(initialized.current&&seen.current.get(item.id)!==item.veredicto&&(rivalNotifications||item.usuario_id===String(user.id)))latest=item;
      seen.current.set(item.id,item.veredicto);
    }
    initialized.current=true;
    if(latest)setNotice({id:`${latest.id}:${latest.veredicto}`,text:`${author(latest)} · Intento #${latest.id}: ${verdictLabels[latest.veredicto]}`,pending:latest.veredicto==='pendiente'});
  },[activity,rivalNotifications]);
  useEffect(()=>{if(!notice)return;const timeout=setTimeout(()=>setNotice(null),10000);return ()=>clearTimeout(timeout);},[notice]);
  const waiting=duel.estado==='en_curso'&&activity.some(s=>s.veredicto==='aceptado');
  const visible=expanded?activity:activity.slice(0,6);
  return <>
    {notice&&duel.estado==='en_curso'&&<aside className="duel-notice" aria-label="Aviso del duelo"><p role="status" aria-live="polite">{notice.text}</p><button className="text-link" onClick={()=>setNotice(null)} aria-label="Cerrar aviso del duelo">×</button></aside>}
    <section className="workspace-panel duel-live" aria-labelledby="duel-live-title"><div className="duel-live-heading"><h2 id="duel-live-title">Actividad del duelo</h2><span className={connected?'duel-live-connected':'duel-live-offline'}>{connected?'En directo':'Recuperando conexión'}</span></div>
      <div className="duel-live-players">{duel.jugadores.map(p=><DuelPlayer key={p.id} player={p} userId={user.id} showStatus/>)}</div>
      {duel.modalidad==='clasificatoria'&&duel.estado==='en_curso'&&duel.jugadores.filter(p=>!p.conectado).map(p=><p key={p.id} role="status" className="duel-adjudicating">{p.id===String(user.id)?'Estás sin conexión.':'Tu rival está sin conexión.'} Plazo para volver: {new Date(p.reconectar_antes).toLocaleTimeString('es-ES')}. Si no vuelve en 60 segundos, se aplicará la penalización.</p>)}
      {waiting&&<p role="status" className="duel-adjudicating">Hay una solución aceptada. Se están revisando los envíos anteriores antes de confirmar el ganador.</p>}
      {visible.length?<ol className="duel-event-list" aria-label="Actividad de ambos jugadores">{visible.map(item=><li key={item.id}>
        <span className={`duel-event-dot duel-event-${item.veredicto}`} aria-hidden="true"/>
        <div><strong>{author(item)} {item.usuario_id===String(user.id)?'has enviado':'ha enviado'} una solución</strong><span>Intento #{item.id} · {verdictLabels[item.veredicto]}</span></div><time dateTime={item.enviado_en}>{time.format(new Date(item.enviado_en))}</time>
      </li>)}</ol>:<p className="duel-no-attempts">Sin envíos.</p>}
      {activity.length>6&&<button className="text-link" onClick={()=>setExpanded(v=>!v)}>{expanded?'Ver menos actividad':'Ver más actividad'}</button>}
    </section>
  </>;
}
