import UserAvatar from '../UserAvatar.jsx';
import RankBadge from '../RankBadge.jsx';
import { verdictLabels } from '../SubmissionResult.jsx';

export default function DuelPlayer({player,userId,showStatus=false,winner=false}) {
  const own=player.id===String(userId);
  const pending=player.ultimo_veredicto==='pendiente';
  return <article className={`duel-player${pending?' duel-player-pending':''}`} aria-label={own?'Tu jugador':'Tu rival'}>
    <UserAvatar user={player} size={64} className="duel-player-avatar"/>
    <div className="duel-player-details"><span className="duel-player-label">{winner ? 'Victoria para' : own ? 'Tú' : 'Tu rival'}</span><strong>{player.alias}</strong>
      <RankBadge rank={player.rango} name={player.rango_nombre}/>
      <span className="duel-player-ranking">#{player.puesto_global}{winner ? ' global' : ' en la clasificación'} · {player.puntuacion.toLocaleString('es-ES')} puntos</span>
      {showStatus&&<div className="duel-player-state"><span className={pending?'duel-pending-dot':undefined} aria-hidden="true"/>
        <span>{player.intentos} {player.intentos===1?'intento':'intentos'} · {pending?'Esperando resultado':player.ultimo_veredicto?verdictLabels[player.ultimo_veredicto]:'Preparando la solución'}</span></div>}
    </div>
  </article>;
}
