import { judge } from './judge.mjs';

const verdicts = {
  ACCEPTED: 'aceptado', WRONG_ANSWER: 'respuesta_incorrecta',
  COMPILATION_ERROR: 'error_compilacion', RUNTIME_ERROR: 'error_ejecucion',
  TIME_LIMIT_EXCEEDED: 'tiempo_excedido', MEMORY_LIMIT_EXCEEDED: 'memoria_excedida', SYSTEM_ERROR: 'error_interno',
};

// El worker tiene el bloqueo asesor de la cola durante toda su vida.
// El envío sigue pendiente si el proceso se interrumpe: el siguiente lo retoma.
export async function processNext(pool, evaluate = judge) {
  const { rows } = await pool.query(`SELECT s.id, s.codigo, s.lenguaje, e.evaluacion_habilitada,
      coalesce((SELECT json_agg(json_build_object('input', c.entrada, 'expected', c.salida_esperada) ORDER BY c.id)
        FROM public.casos_prueba c WHERE c.ejercicio_id = e.id), '[]'::json) AS tests
    FROM public.envios s JOIN public.ejercicios e ON e.id = s.ejercicio_id
    WHERE s.veredicto = 'pendiente' AND s.duelo_id IS NULL ORDER BY s.enviado_en, s.id LIMIT 1`);
  const submission = rows[0];
  if (!submission) return false;
  let result;
  if (!submission.evaluacion_habilitada || submission.lenguaje !== 'java' || !submission.tests.length) {
    result = { verdict: 'SYSTEM_ERROR', message: 'Este ejercicio no está preparado para la evaluación.' };
  } else {
    result = await evaluate(submission.codigo, { tests: submission.tests });
  }
  await pool.query(`UPDATE public.envios SET veredicto = $2, mensaje = $3, diagnostico = $4, evaluado_en = CURRENT_TIMESTAMP
    WHERE id = $1 AND veredicto = 'pendiente'`, [submission.id, verdicts[result.verdict] || 'error_interno', result.message, result.diagnostics || null]);
  return true;
}
