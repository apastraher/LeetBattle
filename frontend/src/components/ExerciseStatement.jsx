import ExerciseText from './ExerciseText.jsx';

export default function ExerciseStatement({ exercise }) {
  return <>
    <ExerciseText>{exercise.enunciado}</ExerciseText>
    {exercise.descripcion_entrada && <><h3>Entrada</h3><ExerciseText>{exercise.descripcion_entrada}</ExerciseText></>}
    {exercise.descripcion_salida && <><h3>Salida</h3><ExerciseText>{exercise.descripcion_salida}</ExerciseText></>}
    {exercise.ejemplos.map((example, index) => <div className="exercise-example" key={index}>
      <div><h3>Entrada de ejemplo</h3><pre tabIndex={0}><code>{example.entrada}</code></pre></div>
      <div><h3>Salida de ejemplo</h3><pre tabIndex={0}><code>{example.salida}</code></pre>{!example.salida && <p className="exercise-note">No se escribe ninguna línea.</p>}</div>
    </div>)}
    {exercise.fuente === 'aceptaelreto.com' && <p className="exercise-credit">Basado en el ejercicio {exercise.id_en_fuente} de ¡Acepta el reto!</p>}
  </>;
}
