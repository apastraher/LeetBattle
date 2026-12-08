import { useId } from 'react';
import { Link } from 'react-router-dom';
import ExerciseStatement from './ExerciseStatement.jsx';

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
              <ExerciseStatement exercise={exercise} />
              <Link className="secondary-button exercise-start" to={`/ejercicios/${exercise.id}`}>Resolver ejercicio <span aria-hidden="true">→</span></Link>
            </>}
      </div>
    </dialog>
  );
}
