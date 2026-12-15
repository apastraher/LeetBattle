// 25 puntos entre iguales. La escala de 2.000 respeta los rangos existentes.
export const ratingRules = Object.freeze({base:25,minimo:5,maximo:45,escala:2000,bonificacionDesconexion:0.25,penalizacionDesconexion:10,segundosReconexion:60});

export function victoryPoints(winner,loser) {
  const expected=1/(1+10**((loser-winner)/ratingRules.escala));
  return Math.max(ratingRules.minimo,Math.min(ratingRules.maximo,Math.round(2*ratingRules.base*(1-expected))));
}

export function ratingChanges(players,winnerId,reason) {
  if(reason==='doble_desconexion')return players.map(player=>({id:player.usuario_id,
    after:Math.max(0,player.puntos_antes-victoryPoints(players.find(p=>p.usuario_id!==player.usuario_id).puntos_antes,player.puntos_antes)-ratingRules.penalizacionDesconexion)}));
  const winner=players.find(p=>p.usuario_id===winnerId),loser=players.find(p=>p.usuario_id!==winnerId);
  const normal=victoryPoints(winner.puntos_antes,loser.puntos_antes);
  const disconnected=reason==='desconexion';
  return [{id:winner.usuario_id,after:winner.puntos_antes+(disconnected?Math.max(1,Math.round(normal*ratingRules.bonificacionDesconexion)):normal)},
    {id:loser.usuario_id,after:Math.max(0,loser.puntos_antes-normal-(disconnected?ratingRules.penalizacionDesconexion:0))}];
}
