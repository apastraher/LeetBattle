import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

export const sourceBytes = 32 * 1024;
export const validId = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
const publicFields = 'id, ejercicio_id, lenguaje, enviado_en, veredicto, mensaje, diagnostico, evaluado_en';

export function createEnviosRouter({ pool, limit = 10 }) {
  const router = Router();
  router.use((req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ message: 'Inicia sesión para enviar soluciones y consultar tus envíos.' });
    next();
  });
  const limiter = rateLimit({ windowMs: 60_000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Has enviado muchas soluciones. Espera un minuto antes de volver a intentarlo.' } });

  router.get('/', async (req, res) => {
    const id = req.query.ejercicio_id;
    if (!validId(id)) return res.status(400).json({ message: 'El identificador del ejercicio no es válido.' });
    const { rows } = await pool.query(`SELECT ${publicFields} FROM public.envios
      WHERE usuario_id = $1 AND ejercicio_id = $2 AND duelo_id IS NULL ORDER BY enviado_en DESC, id DESC LIMIT 20`, [req.session.userId, id]);
    res.json({ envios: rows });
  });

  router.post('/', limiter, async (req, res) => {
    const { ejercicio_id: id, lenguaje, codigo } = req.body || {};
    if (!validId(id)) return res.status(400).json({ message: 'El identificador del ejercicio no es válido.' });
    if (lenguaje !== 'java') return res.status(400).json({ message: 'Por ahora puedes enviar soluciones en Java 21.' });
    if (typeof codigo !== 'string' || !codigo.trim() || codigo.includes('\0') || Buffer.byteLength(codigo, 'utf8') > sourceBytes) {
      return res.status(400).json({ message: 'Escribe una solución de hasta 32 KiB, sin caracteres nulos.' });
    }
    const { rows: exercises } = await pool.query('SELECT evaluacion_habilitada FROM public.ejercicios WHERE id = $1', [id]);
    if (!exercises[0]) return res.status(404).json({ message: 'No se ha encontrado el ejercicio.' });
    if (!exercises[0].evaluacion_habilitada) return res.status(409).json({ message: 'La evaluación de este ejercicio todavía no está disponible. Puedes preparar tu solución.' });
    // La restricción de PostgreSQL también protege ante peticiones simultáneas.
    const { rows } = await pool.query(`INSERT INTO public.envios (usuario_id, ejercicio_id, codigo, lenguaje)
      VALUES ($1, $2, $3, $4) ON CONFLICT (usuario_id) WHERE veredicto = 'pendiente' AND duelo_id IS NULL
      DO NOTHING RETURNING ${publicFields}`, [req.session.userId, id, codigo, lenguaje]);
    if (!rows[0]) return res.status(409).json({ message: 'Ya tienes una solución en cola. Espera su resultado antes de enviar otra.' });
    res.status(202).json({ envio: rows[0] });
  });

  router.get('/:id', async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'El identificador del envío no es válido.' });
    const { rows } = await pool.query(`SELECT ${publicFields} FROM public.envios WHERE id = $1 AND usuario_id = $2 AND duelo_id IS NULL`, [req.params.id, req.session.userId]);
    if (!rows[0]) return res.status(404).json({ message: 'No se ha encontrado el envío.' });
    res.json({ envio: rows[0] });
  });
  return router;
}
