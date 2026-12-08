import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout.jsx';
import RankBadge, { RankIcon } from '../components/RankBadge.jsx';
import { rankingRequest } from '../api/clasificacion.js';
import UserAvatar from '../components/UserAvatar.jsx';

const number = new Intl.NumberFormat('es-ES');
const scopes = { global: 'Global', amigos: 'Amigos', 'mi-rango': 'Mi rango' };
const orders = { puntos: 'Puntos', envios: 'Envíos', correctos: 'Correctos', usuario: 'Usuario' };
const rankIds = ['bronce', 'plata', 'oro', 'diamante', 'maestro'];

export default function RankingPage({ user, onLogout }) {
  const [params, setParams] = useSearchParams();
  const scope = Object.hasOwn(scopes, params.get('ambito')) ? params.get('ambito') : 'global';
  const order = Object.hasOwn(orders, params.get('orden')) ? params.get('orden') : 'puntos';
  const direction = params.get('direccion') === 'asc' ? 'asc' : 'desc';
  const rank = rankIds.includes(params.get('rango')) ? params.get('rango') : '';
  const query = (params.get('q') || '').slice(0, 64);
  const page = /^[1-9]\d{0,6}$/.test(params.get('pagina') || '') ? Number(params.get('pagina')) : 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const friendsPending = scope === 'amigos';
  const locked = !user && scope === 'mi-rango';
  const apiParams = new URLSearchParams({ ambito: locked || friendsPending ? 'global' : scope, orden: order, direccion: direction, rango: rank, q: query, pagina: String(page) }).toString();

  useEffect(() => { document.title = 'Clasificación · LeetBattle'; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      rankingRequest(`clasificacion?${apiParams}`, { signal: controller.signal })
        .then((value) => { if (!controller.signal.aborted) setData(value); })
        .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [apiParams, attempt, user?.id]);

  function update(values) {
    const next = new URLSearchParams(params);
    next.delete('pagina');
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }
  function sort(value) {
    update({ orden: value, direccion: order === value ? (direction === 'desc' ? 'asc' : 'desc') : value === 'usuario' ? 'asc' : 'desc' });
  }
  const me = user ? data?.yo : null;
  const ranks = data?.rangos || [];
  const myRank = ranks.find((item) => item.id === me?.rango);
  const nextRank = ranks.find((item) => item.puntos_minimos > me?.puntuacion);
  const progress = me && myRank ? (nextRank ? Math.min(100, 100 * (me.puntuacion - myRank.puntos_minimos) / (nextRank.puntos_minimos - myRank.puntos_minimos)) : 100) : 0;
  const filtered = query || rank;

  return <SiteLayout user={user} onLogout={onLogout}>
    <main id="contenido" className="exercises-content ranking-content" tabIndex={-1}>
      <div className="catalog-heading">
        <div><p className="hero-eyebrow">Cada punto cuenta</p><h1>Clasificación</h1><p>Encuentra tu posición y el próximo nivel al que quieres llegar.</p></div>
      </div>
      {me && <section className="ranking-personal" aria-label="Tu clasificación global">
        <div><span className="ranking-meta">Tu puesto global</span><strong>#{number.format(me.puesto)}</strong></div>
        <div><span className="ranking-meta">Tus puntos</span><strong>{number.format(me.puntuacion)} <small>pts</small></strong></div>
        <div className="ranking-progress"><RankBadge rank={me.rango} name={myRank?.nombre} />
          <progress value={progress} max="100" aria-label={nextRank ? `Progreso hacia ${nextRank.nombre}` : 'Rango máximo alcanzado'} />
          <span>{nextRank ? `${number.format(nextRank.puntos_minimos - me.puntuacion)} puntos para ${nextRank.nombre}` : 'Has alcanzado el rango más alto'}</span>
        </div>
      </section>}
      <div className="catalog-layout ranking-layout">
        <aside className="catalog-sidebar" aria-label="Filtros de clasificación">
          <fieldset className="difficulty-filters rank-filters"><legend>Rangos</legend>
            <label className="difficulty-option"><input type="radio" name="rango" checked={!rank} onChange={() => update({ rango: '' })} /><span>Todos los rangos</span></label>
            {ranks.map((item, index) => <label className="difficulty-option rank-option" key={item.id}>
              <input type="radio" name="rango" checked={rank === item.id} onChange={() => update({ rango: item.id })} />
              <RankIcon rank={item.id} /><span><strong>{item.nombre}</strong><small>{number.format(item.puntos_minimos)}{ranks[index + 1] ? `–${number.format(ranks[index + 1].puntos_minimos - 1)}` : '+'} pts</small></span>
            </label>)}
          </fieldset>
          <p className="catalog-help">Tu rango depende de tus puntos de clasificación. Los empates comparten puesto global.</p>
        </aside>
        <section className="catalog-panel ranking-panel" aria-label="Clasificación de jugadores" aria-busy={loading}>
          <div className="ranking-scopes" role="group" aria-label="Ámbito de clasificación">
            {Object.entries(scopes).map(([value, label]) => <button key={value} aria-pressed={scope === value} onClick={() => update({ ambito: value === 'global' ? '' : value })}>{label}</button>)}
          </div>
          {friendsPending ? <div className="catalog-message"><h2>Amigos · Próximamente</h2><p>La clasificación de amigos estará disponible cuando se incorpore esta función.</p></div>
            : locked ? <div className="catalog-message"><h2>Encuentra a jugadores de tu nivel</h2><p>Inicia sesión para ver tu rango y a quienes lo comparten.</p><Link className="secondary-button" to="/iniciar-sesion">Iniciar sesión</Link></div>
            : <>
              <div className="catalog-toolbar ranking-toolbar">
                <div className="catalog-search field"><label htmlFor="ranking-search">Buscar usuario</label><input id="ranking-search" type="search" value={query} maxLength={64} onChange={(event) => update({ q: event.target.value })} placeholder="Buscar por alias" /></div>
                <div className="field ranking-order"><label htmlFor="ranking-order">Ordenar por</label><select id="ranking-order" value={`${order}:${direction}`} onChange={(event) => { const [orden, direccion] = event.target.value.split(':'); update({ orden, direccion }); }}>
                  <option value="puntos:desc">Más puntos</option><option value="puntos:asc">Menos puntos</option>
                  <option value="envios:desc">Más envíos</option><option value="envios:asc">Menos envíos</option>
                  <option value="correctos:desc">Más correctos</option><option value="correctos:asc">Menos correctos</option>
                  <option value="usuario:asc">Usuario: A–Z</option><option value="usuario:desc">Usuario: Z–A</option>
                </select></div>
              </div>
              {loading ? <div className="catalog-message" role="status">Cargando clasificación…</div>
                : error ? <div className="catalog-message"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Volver a intentar</button></div>
                  : <>
                    <div className="ranking-results"><p role="status">{number.format(data?.total || 0)} {data?.total === 1 ? 'jugador' : 'jugadores'} · {scopes[scope]}</p>{filtered && <button className="text-link" onClick={() => update({ q: '', rango: '' })}>Limpiar filtros</button>}</div>
                    {data?.usuarios.length ? <div className="catalog-table-scroll" role="region" aria-label="Tabla de clasificación" tabIndex={0}>
                      <table className="catalog-table ranking-table"><caption className="sr-only">Clasificación de jugadores. El puesto siempre corresponde a los puntos en la clasificación global.</caption>
                        <thead><tr><th scope="col">Puesto</th>{['usuario', 'puntos', 'envios', 'correctos'].map((value) => <th key={value} scope="col" aria-sort={order === value ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}><button onClick={() => sort(value)}>{orders[value]}<span aria-hidden="true">{order === value ? direction === 'asc' ? '↑' : '↓' : '↕'}</span></button></th>)}<th scope="col">Rango</th></tr></thead>
                        <tbody>{data.usuarios.map((player) => <tr key={player.id} className={player.id === String(user?.id) ? 'ranking-self' : undefined}>
                          <td className="ranking-position">#{number.format(player.puesto)}</td><th scope="row"><span className="ranking-player">{player.avatarUrl ? <UserAvatar user={player} className="ranking-avatar" size={36} alt="" /> : <span className="ranking-avatar" aria-hidden="true">{player.alias.slice(0, 2).toLocaleUpperCase('es')}</span>}<span>{player.alias}</span>{player.id === String(user?.id) && <small>Tú</small>}</span></th>
                          <td className="ranking-points">{number.format(player.puntuacion)}</td><td>{number.format(player.envios)}</td><td>{number.format(player.correctos)}</td><td><RankBadge rank={player.rango} name={ranks.find((item) => item.id === player.rango)?.nombre} /></td>
                        </tr>)}</tbody>
                      </table>
                    </div> : <div className="catalog-message"><h2>{data?.total ? 'Esta página no tiene jugadores' : filtered ? 'No hay coincidencias' : 'Todavía no hay jugadores'}</h2><p>{data?.total ? 'Vuelve al principio para ver los resultados.' : filtered ? 'Prueba con otro alias o elige otro rango.' : 'Vuelve pronto para consultar la clasificación.'}</p>{data?.total > 0 && <button className="secondary-button" onClick={() => update({ pagina: '' })}>Volver a la primera página</button>}</div>}
                    {data?.paginas > 1 && <nav className="ranking-pagination" aria-label="Páginas de clasificación"><button className="secondary-button" disabled={page <= 1} onClick={() => update({ pagina: String(page - 1) })}>Anterior</button><span>Página {page} de {data.paginas}</span><button className="secondary-button" disabled={page >= data.paginas} onClick={() => update({ pagina: String(page + 1) })}>Siguiente</button></nav>}
                  </>}
            </>}
          <div className="catalog-footnote"><p>El puesto se calcula por puntos; los envíos y correctos proceden de soluciones reales.</p></div>
        </section>
      </div>
    </main>
  </SiteLayout>;
}
