const levels = ['bronce', 'plata', 'oro', 'diamante', 'maestro'];

export function RankIcon({ rank }) {
  const type = levels.includes(rank) ? rank : 'bronce';
  return <img className="rank-icon" src={`/rangos/${type}.webp`} width="192" height="154" alt="" aria-hidden="true" decoding="async" />;
}

export default function RankBadge({ rank, name }) {
  return <span className="rank-badge"><RankIcon rank={rank} /><span>{name}</span></span>;
}
