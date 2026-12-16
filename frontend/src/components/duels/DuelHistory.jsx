import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { duelRequest } from '../../api/duelos.js';
import UserAvatar from '../UserAvatar.jsx';
import RankBadge from '../RankBadge.jsx';

const results = { victoria: 'Victoria', derrota: 'Derrota', sin_ganador: 'Sin ganador' };
const levels = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function duration(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
}

function HistoryRow({ game }) {
  const { rival, puntos } = game;
  return <tr>
    <td><div className="past-rival">
      <UserAvatar user={rival} className="ranking-avatar" alt="" size={36}/>
      <div><strong>{rival.alias}</strong><RankBadge rank={rival.rango} name={rival.rango_nombre}/></div>
    </div></td>
    <td><strong>{game.titulo}</strong><span>{levels[game.dificultad]} · {game.modalidad === 'casual' ? 'Casual' : 'Clasificatoria'}</span></td>
    <td><time dateTime={game.fin}>{dateFormat.format(new Date(game.fin))}</time><span>Duración {duration(game.duracion)}</span></td>
    <td className={`past-result past-${game.resultado}`}><strong>{results[game.resultado]}</strong>
      <span>{puntos == null ? 'Sin puntos' : `${puntos > 0 ? '+' : ''}${puntos} ${Math.abs(puntos) === 1 ? 'punto' : 'puntos'}`}</span>
    </td>
    <td><Link className="text-link" to={'/duelos/' + game.codigo} aria-label={`Ver resumen contra ${rival.alias}, ${game.titulo}`}>Ver resumen</Link></td>
  </tr>;
}

export default function DuelHistory() {
  const [params, setParams] = useSearchParams();
  const mode = params.get('modalidad') || '';
  const result = params.get('resultado') || '';
  const page = Number(params.get('pagina')) || 1;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ modalidad: mode, resultado: result, pagina: page });
    setData(null);
    setError('');
    duelRequest('/historial?' + query, undefined, controller.signal)
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [mode, result, page, attempt]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    next.delete('pagina');
    if (value && value !== 1) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return <section className="workspace-panel past-games" aria-labelledby="history-title">
    <div className="past-heading">
      <h2 id="history-title">Historial de duelos</h2>
      <label>Modalidad<select value={mode} onChange={event => update('modalidad', event.target.value)}>
        <option value="">Todas</option><option value="casual">Casual</option><option value="clasificatoria">Clasificatoria</option>
      </select></label>
      <label>Resultado<select value={result} onChange={event => update('resultado', event.target.value)}>
        <option value="">Todos</option>{Object.entries(results).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
    </div>
    {error ? <div className="catalog-message"><p className="form-error" role="alert">{error}</p>
      <button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Volver a intentar</button></div>
      : !data ? <p className="catalog-message" role="status">Cargando historial…</p>
      : !data.partidas.length ? <div className="catalog-message">
        <p role="status">{mode || result || page !== 1 ? 'No hay duelos con estos filtros.' : 'Todavía no has terminado ningún duelo.'}</p>
        {(mode || result || page !== 1) && <button className="secondary-button" onClick={() => setParams({}, { replace: true })}>Ver todos los duelos</button>}
      </div> : <>
        <table aria-labelledby="history-title">
          <thead><tr><th>Rival</th><th>Ejercicio</th><th>Fecha y duración</th><th>Resultado</th><th><span className="sr-only">Partida</span></th></tr></thead>
          <tbody>{data.partidas.map(game => <HistoryRow key={game.codigo} game={game}/>)}</tbody>
        </table>
        {(page > 1 || data.hayMas) && <nav className="ranking-pagination" aria-label="Páginas del historial">
          <button className="secondary-button" disabled={page <= 1} onClick={() => update('pagina', page - 1)}>Anterior</button>
          <span aria-live="polite">Página {page}</span>
          <button className="secondary-button" disabled={!data.hayMas} onClick={() => update('pagina', page + 1)}>Siguiente</button>
        </nav>}
      </>}
  </section>;
}
