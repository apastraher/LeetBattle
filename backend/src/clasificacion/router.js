import { Router } from 'express';

const orders = { puntos: 'puntuacion', envios: 'envios', correctos: 'correctos', usuario: 'lower(alias)' };

export function createClasificacionRouter({ pool }) {
  const router = Router();
  router.get('/', async (req, res) => {
    const { ambito = 'global', rango = '', q = '', orden = 'puntos', direccion = 'desc', pagina = '1' } = req.query;
    if (Object.keys(req.query).some((key) => !['ambito', 'rango', 'q', 'orden', 'direccion', 'pagina'].includes(key))
      || !['global', 'mi-rango'].includes(ambito)
      || typeof rango !== 'string' || typeof q !== 'string' || q.length > 64
      || typeof orden !== 'string' || !Object.hasOwn(orders, orden) || !['asc', 'desc'].includes(direccion)
      || typeof pagina !== 'string' || !/^[1-9]\d{0,6}$/.test(pagina)) {
      return res.status(400).json({ message: 'Los filtros de clasificación no son válidos.' });
    }
    if (ambito !== 'global' && !req.session.userId) {
      return res.status(401).json({ message: 'Inicia sesión para consultar esta clasificación.' });
    }
    const { rows: rangos } = await pool.query('SELECT id, nombre, puntos_minimos FROM public.rangos ORDER BY puntos_minimos');
    if (rango && !rangos.some(({ id }) => id === rango)) return res.status(400).json({ message: 'El rango no es válido.' });

    // El puesto global se calcula antes de buscar, filtrar u ordenar.
    // Solo los identificadores de columnas de la lista cerrada se interpolan.
    const { rows: [result] } = await pool.query(`
      WITH estadisticas AS (
        SELECT usuario_id, count(*)::integer AS envios,
               count(*) FILTER (WHERE veredicto = 'aceptado')::integer AS correctos
        FROM public.envios GROUP BY usuario_id
      ), clasificacion AS (
        SELECT u.id::text, u.alias, u.puntuacion,
               coalesce(e.envios, 0) AS envios, coalesce(e.correctos, 0) AS correctos,
               r.id AS rango, (rank() OVER (ORDER BY u.puntuacion DESC))::integer AS puesto
        FROM public.usuarios u
        LEFT JOIN estadisticas e ON e.usuario_id = u.id
        CROSS JOIN LATERAL (
          SELECT id FROM public.rangos WHERE puntos_minimos <= u.puntuacion ORDER BY puntos_minimos DESC LIMIT 1
        ) r
      ), filtrada AS (
        SELECT c.* FROM clasificacion c
        WHERE ($2 = '' OR c.rango = $2)
          AND strpos(lower(c.alias), lower($3)) > 0
          AND ($4 = 'global'
            OR ($4 = 'mi-rango' AND c.rango = (SELECT rango FROM clasificacion WHERE id = $1)))
      ), pagina AS (
        SELECT * FROM filtrada ORDER BY ${orders[orden]} ${direccion}, puntuacion DESC, lower(alias), id::bigint
        LIMIT 20 OFFSET $5
      )
      SELECT coalesce((SELECT json_agg(p) FROM pagina p), '[]'::json) AS usuarios,
             (SELECT count(*)::integer FROM filtrada) AS total,
             (SELECT row_to_json(c) FROM clasificacion c WHERE id = $1) AS yo
    `, [req.session.userId || null, rango, q.trim(), ambito, (Number(pagina) - 1) * 20]);
    res.json({ ...result, rangos, pagina: Number(pagina), paginas: Math.ceil(result.total / 20) });
  });
  return router;
}
