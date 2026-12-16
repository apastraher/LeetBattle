import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Rematches, RematchButton, useRematches } from './Rematches.jsx';
import DuelPlayer from './DuelPlayer.jsx';
import StatusIcon from '../StatusIcon.jsx';

export default function DuelResult({duel,user}) {
  const dialog=useRef(null);
  const [open, setOpen] = useState(false);
  const casual = duel.estado === 'finalizado' && duel.modalidad === 'casual';
  const controls = useRematches(casual, duel.codigo);
  const rematches = casual && <Rematches controls={controls} userId={user.id}/>;
  const rematch = casual && <RematchButton code={duel.codigo} controls={controls}/>;
  const practice = duel.estado === 'finalizado' && (
    <Link className={open ? 'text-link' : 'secondary-button'} to={'/ejercicios/' + duel.ejercicio_id} onClick={remember}>
      Practicar ejercicio
    </Link>
  );
  function show() { dialog.current.showModal(); setOpen(true); }
  const key=`leetbattle:resultado:${user.id}:${duel.codigo}`;
  const won=duel.ganador_id===String(user.id);
  const winner=duel.jugadores.find(p=>p.id===duel.ganador_id);
  const cancelled=duel.estado==='cancelado';
  const title=cancelled?'Sala cancelada':duel.motivo==='doble_desconexion'?'Duelo sin ganador':won?'Has ganado el duelo':'Has perdido el duelo';
  const explanation=cancelled?'La sala se ha cerrado antes de empezar.':duel.motivo==='doble_desconexion'?'Los dos jugadores han agotado el plazo de reconexión. Ambos reciben una penalización.':duel.motivo==='desconexion'?(won?'Tu rival no ha vuelto en los 60 segundos de reconexión. Recibes una recompensa reducida.':'Has agotado los 60 segundos de reconexión. Se aplica la derrota y una penalización adicional.'):duel.motivo==='abandono'?(won?'Tu rival ha abandonado la partida.':'Has abandonado la partida. Tu rival gana el duelo.'):(won?'Tu solución ha sido la primera correcta.':'Tu rival ha enviado la primera solución correcta.');
  const own=duel.jugadores.find(p=>p.id===String(user.id));
  const change=own?.puntos_despues==null?null:own.puntos_despues-own.puntos_antes;
  const points=duel.modalidad==='clasificatoria'&&change!==null?`${change>=0?'+':''}${change} puntos · ${own.puntos_antes.toLocaleString('es-ES')} → ${own.puntos_despues.toLocaleString('es-ES')} puntos`:'Partida casual: la puntuación no cambia.';
  useEffect(()=>{
    let dismissed=false;try{dismissed=sessionStorage.getItem(key)==='visto';}catch{ /* El resumen sigue visible en la página. */ }
    if(!dismissed&&!dialog.current.open)show();
  },[key]);
  function remember(){try{sessionStorage.setItem(key,'visto');}catch{ /* No es esencial para conservar el resultado. */ }}
  return <>
    <section className={`workspace-panel duel-outcome ${won?'duel-outcome-win':cancelled?'':'duel-outcome-loss'}`} aria-labelledby="duel-outcome-title">
      <span className="duel-outcome-symbol"><StatusIcon type={cancelled?'cancel':won?'success':'loss'}/></span><div><h2 id="duel-outcome-title">{title}</h2><p>{explanation}</p><p className="duel-points">{points}</p></div>
      <div className="past-actions"><button className="secondary-button" onClick={show}>Ver resultado</button>{!open && <>{rematch}{practice}</>}</div>
      {!open && rematches}
    </section>
    <dialog ref={dialog} className={`duel-result-dialog ${won?'duel-result-win':cancelled?'':'duel-result-loss'}`} aria-labelledby="duel-result-title" aria-describedby="duel-result-explanation" onClose={() => { remember(); setOpen(false); }}>
      <header className="duel-result-heading">
        <span className="duel-outcome-symbol"><StatusIcon type={cancelled?'cancel':won?'success':'loss'}/></span>
        <h2 id="duel-result-title">{title}</h2>
      </header>
      <p id="duel-result-explanation">{explanation}</p>
      {winner && <DuelPlayer player={winner} userId={user.id} winner/>}
      <p className="duel-points">{points}</p>
      {open && rematches}
      <div className="duel-result-actions">
        <button className="primary-button bg-lb-accion text-lb-sobre-accion" onClick={() => dialog.current.close()}>Ver la partida</button>
        {open && rematch}
      </div>
      <div className="duel-result-links">
        {open && practice}
        <Link className="text-link" to="/duelos" onClick={remember}>Volver a duelos</Link>
      </div>
    </dialog>
  </>;
}
