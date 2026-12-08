import { useId } from 'react';
import ExerciseText from './ExerciseText.jsx';

export const difficulties = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

export default function ExerciseDialog({ dialogRef, exercise, loading = false, error = '', onRetry, daily = false }) {
  const titleId = useId();

  return (
    <dialog ref={dialogRef} className="exercise-dialog" aria-labelledby={titleId}
      onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
      <div className="exercise-dialog-content">
        <div className="exercise-heading">
          <p className="eyebrow">{daily ? 'Reto diario' : 'Práctica de programación'}{exercise && ` · ${difficulties[exercise.dificultad]}`}</p>
          <form method="dialog"><button className="dialog-close" aria-label={daily ? 'Cerrar reto' : 'Cerrar ejercicio'} autoFocus>×</button></form>
        </div>
        <h2 id={titleId}>{exercise?.titulo || 'Ejercicio'}</h2>
        {loading ? <p role="status">Cargando enunciado…</p>
          : error ? <><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={onRetry}>Volver a intentar</button></>
            : exercise && <>
              <ExerciseText>{exercise.enunciado}</ExerciseText>
              {exercise.descripcion_entrada && <><h3>Entrada</h3><ExerciseText>{exercise.descripcion_entrada}</ExerciseText></>}
              {exercise.descripcion_salida && <><h3>Salida</h3><ExerciseText>{exercise.descripcion_salida}</ExerciseText></>}
              {exercise.ejemplos.map((ejemplo, index) => <div className="exercise-example" key={index}>
                <div><h3>Entrada de ejemplo</h3><pre><code>{ejemplo.entrada}</code></pre></div>
                <div><h3>Salida de ejemplo</h3><pre><code>{ejemplo.salida}</code></pre></div>
              </div>)}
              {exercise.fuente === 'aceptaelreto.com' && <p className="exercise-credit">Basado en el ejercicio {exercise.id_en_fuente} de ¡Acepta el reto!</p>}
              <p className="exercise-note">La resolución y el envío de soluciones estarán disponibles próximamente.</p>
            </>}
      </div>
    </dialog>
  );
}
