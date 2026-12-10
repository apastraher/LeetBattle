import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import DuelPlayer from './DuelPlayer.jsx';
import StatusIcon from '../StatusIcon.jsx';

export default function DuelResult({duel,user}) {
  const dialog=useRef(null);
  const key=`leetbattle:resultado:${user.id}:${duel.codigo}`;
  const won=duel.ganador_id===String(user.id);
  const winner=duel.jugadores.find(p=>p.id===duel.ganador_id);
  const cancelled=duel.estado==='cancelado';
  const title=cancelled?'Sala cancelada':won?'Has ganado el duelo':'Has perdido el duelo';
  const explanation=cancelled?'La sala se ha cerrado antes de empezar.':duel.motivo==='abandono'?(won?'Tu rival ha abandonado la partida.':'Has abandonado la partida. Tu rival gana el duelo.'):(won?'Tu solución ha sido la primera correcta.':'Tu rival ha enviado la primera solución correcta.');
  useEffect(()=>{
    let dismissed=false;try{dismissed=sessionStorage.getItem(key)==='visto';}catch{ /* El resumen sigue visible en la página. */ }
    if(!dismissed&&!dialog.current.open)dialog.current.showModal();
  },[key]);
  function remember(){try{sessionStorage.setItem(key,'visto');}catch{ /* No es esencial para conservar el resultado. */ }}
  return <>
    <section className={`workspace-panel duel-outcome ${won?'duel-outcome-win':cancelled?'':'duel-outcome-loss'}`} aria-labelledby="duel-outcome-title">
      <span className="duel-outcome-symbol"><StatusIcon type={cancelled?'cancel':won?'success':'loss'}/></span><div><h2 id="duel-outcome-title">{title}</h2><p>{explanation}</p><p>El resultado está guardado. La puntuación no cambia en esta versión.</p></div>
      <button className="secondary-button" onClick={()=>dialog.current.showModal()}>Ver resultado</button>
    </section>
    <dialog ref={dialog} className={`duel-result-dialog ${won?'duel-result-win':cancelled?'':'duel-result-loss'}`} aria-labelledby="duel-result-title" aria-describedby="duel-result-explanation" onClose={remember}>
      <p className="hero-eyebrow">Duelo finalizado</p><span className="duel-outcome-symbol"><StatusIcon type={cancelled?'cancel':won?'success':'loss'}/></span>
      <h2 id="duel-result-title">{title}</h2><p id="duel-result-explanation">{explanation}</p>
      {winner&&<><p className="duel-winner-label">Victoria para</p><DuelPlayer player={winner} userId={user.id}/></>}
      <p className="field-hint">El resultado se ha guardado. La puntuación no cambia en esta versión.</p>
      <div className="duel-result-actions"><button className="primary-button bg-lb-accion text-lb-sobre-accion" onClick={()=>dialog.current.close()}>Ver la partida</button><Link className="secondary-button" to="/duelos" onClick={remember}>Volver a duelos</Link></div>
    </dialog>
  </>;
}
