import { useEffect, useRef, useState } from 'react';
import DuelPlayer from './DuelPlayer.jsx';
import useDuelClock from './useDuelClock.js';

export default function DuelPresentation({duel,user}) {
  const now=useDuelClock(duel);
  const left=Math.max(0,(Date.parse(duel.inicio)-now)/1000);
  const elapsed=(duel.preparacion_segundos||12)-left;
  const stage=elapsed<3?'rival':elapsed<8?'roulette':'ready';
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const panel=useRef(null),roulette=useRef(null);
  useEffect(()=>{panel.current?.focus({preventScroll:true});panel.current?.scrollIntoView({block:'start',behavior:'instant'});},[]);
  useEffect(()=>{if(stage==='roulette')roulette.current?.scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});},[stage,reduced]);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(media.matches);media.addEventListener('change',update);return ()=>media.removeEventListener('change',update);},[]);
  const candidates=duel.candidatos?.length?duel.candidatos:[duel.ejercicio];
  const progress=reduced?1:1-Math.pow(1-Math.max(0,Math.min(1,(elapsed-3)/5)),3);
  const players=[...duel.jugadores].sort((a,b)=>Number(b.id===String(user.id))-Number(a.id===String(user.id)));
  return <section ref={panel} tabIndex={-1} className="workspace-panel duel-presentation" aria-labelledby="duel-presentation-title" data-stage={stage}>
    <p className="hero-eyebrow">{stage==='rival'?'01 · Conoce a tu rival':stage==='roulette'?'02 · El ejercicio del duelo':'03 · Todo listo'}</p>
    <h2 id="duel-presentation-title">{stage==='rival'?'Ya tienes contrincante':stage==='roulette'?'¿Qué ejercicio toca?':'Este es el desafío'}</h2>
    <div className="duel-matchup">{players.map((p,i)=><div className="duel-matchup-side" key={p.id}>{i===1&&<span className="duel-versus" aria-hidden="true">VS</span>}<DuelPlayer player={p} userId={user.id}/></div>)}</div>
    {stage==='rival'?<p className="duel-presentation-caption">El mismo ejercicio para los dos. Sin límite de tiempo. Gana la primera solución correcta.</p>:<>
      <div ref={roulette} className="duel-roulette" aria-hidden="true"><div className="duel-roulette-marker"/>
        <div className="duel-roulette-track" style={{transform:`translateY(${-18*4*progress}rem)`}}>
          {Array.from({length:21},(_,i)=><div className={`duel-roulette-item${i===18?' duel-roulette-chosen':''}`} key={i}>{i===18?duel.ejercicio.titulo:candidates[i%candidates.length]?.titulo}</div>)}
        </div></div>
      <p className="duel-selected-exercise" role="status">{stage==='ready'||reduced?<>Ejercicio seleccionado: <strong>{duel.ejercicio.titulo}</strong></>:'Los nombres se están desplazando…'}</p>
    </>}
    <div className="duel-start-countdown" role="timer" aria-label="Tiempo hasta el inicio"><span>La partida comienza en</span><strong>{Math.ceil(left)}</strong><span>segundos · Inicio simultáneo</span></div>
    <p className="sr-only" role="status">{stage==='rival'?'Rival confirmado.':stage==='roulette'?'Selección del ejercicio en curso.':`Todo listo. El ejercicio es ${duel.ejercicio.titulo}.`}</p>
  </section>;
}
