import { fail } from './service.js';

export async function history(pool, userId, filters) {
  const { modalidad = '', resultado = '', pagina = '1' } = filters;
  if (Object.keys(filters).some(key => !['modalidad', 'resultado', 'pagina'].includes(key))
      || !['', 'casual', 'clasificatoria'].includes(modalidad)
      || !['', 'victoria', 'derrota', 'sin_ganador'].includes(resultado)
      || typeof pagina !== 'string' || !/^[1-9]\d{0,6}$/.test(pagina)) {
    fail(400, 'Los filtros del historial no son válidos.');
  }
  const size = 10;
  const { rows } = await pool.query(`WITH partidas AS (
    SELECT d.id, d.codigo, d.modalidad, d.inicio, d.fin, d.ejercicio_id,
      CASE WHEN d.ganador_id IS NULL THEN 'sin_ganador' WHEN d.ganador_id = $1 THEN 'victoria' ELSE 'derrota' END AS resultado,
      CASE WHEN d.modalidad = 'clasificatoria' THEN p.puntos_despues - p.puntos_antes END AS puntos
    FROM public.participantes_duelo p JOIN public.duelos d ON d.id = p.duelo_id
    WHERE p.usuario_id = $1 AND d.estado = 'finalizado' AND d.codigo IS NOT NULL
      AND ($2 = '' OR d.modalidad = $2)
  ), pagina AS (
    SELECT * FROM partidas WHERE ($3 = '' OR resultado = $3)
    ORDER BY fin DESC, id DESC LIMIT $4 OFFSET $5
  )
  SELECT p.codigo, p.modalidad, p.fin, p.resultado, p.puntos, p.ejercicio_id, e.titulo, e.dificultad,
    floor(extract(epoch FROM p.fin - p.inicio))::int AS duracion,
    u.id, u.alias, u.foto_version, r.id AS rango, r.nombre AS rango_nombre
  FROM pagina p JOIN public.ejercicios e ON e.id = p.ejercicio_id
  JOIN public.participantes_duelo rival ON rival.duelo_id = p.id AND rival.usuario_id <> $1
  JOIN public.usuarios u ON u.id = rival.usuario_id
  CROSS JOIN LATERAL (SELECT id, nombre FROM public.rangos WHERE puntos_minimos <= rival.puntos_antes
    ORDER BY puntos_minimos DESC LIMIT 1) r
  ORDER BY p.fin DESC, p.id DESC`, [userId, modalidad, resultado, size + 1, (Number(pagina) - 1) * size]);
  const partidas = rows.slice(0, size).map(({ id, alias, rango, rango_nombre, foto_version, ...game }) => ({
    ...game, rival: { id, alias, rango, rango_nombre,
      avatarUrl: foto_version ? `/api/clasificacion/${id}/avatar?v=${foto_version}` : null },
  }));
  return { partidas, hayMas: rows.length > size };
}
