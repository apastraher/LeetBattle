import { useEffect, useLayoutEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout.jsx';
import { verdictLabels } from '../components/SubmissionResult.jsx';

const topics = [['empezar', 'Tu primer envío'], ['resultados', 'Resultados del juez'], ['duelos', 'Duelos y puntos'], ['cuenta', 'Editor y cuenta']];
const verdictHelp = {
  pendiente: 'Tu envío está esperando al juez. El resultado se actualizará automáticamente; no hace falta volver a enviarlo.',
  aceptado: 'Tu programa ha superado todas las pruebas del ejercicio.',
  respuesta_incorrecta: 'La salida no coincide con la esperada en alguna prueba. Revisa el formato, los límites de la entrada y los casos extremos.',
  error_compilacion: 'Java no ha podido compilar el programa. Abre los mensajes del compilador y revisa la clase Main, las llaves y los tipos.',
  error_ejecucion: 'El programa se ha detenido durante una prueba. Revisa índices, divisiones y la lectura de la entrada.',
  tiempo_excedido: 'Alguna prueba ha superado el tiempo permitido. Busca bucles que no terminan o una solución más eficiente.',
  memoria_excedida: 'El programa ha superado la memoria permitida. Revisa el tamaño de las estructuras y los datos que acumulas.',
  error_interno: 'El juez no ha podido completar la evaluación. No significa que tu solución sea incorrecta. Inténtalo más tarde.',
};
const example = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        int numero = entrada.nextInt();
        System.out.println(numero);
    }
}`;

export default function HelpPage({ user, onLogout }) {
  const { hash } = useLocation();
  useEffect(() => { document.title = 'Ayuda · LeetBattle'; }, []);
  useLayoutEffect(() => {
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      target.focus({ preventScroll: true });
    } else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [hash]);

  return <SiteLayout user={user} onLogout={onLogout}>
    <main id="contenido" className="exercises-content help-page" tabIndex={-1}>
      <div className="catalog-heading"><div><h1>Ayuda</h1><p>LeetBattle es un espacio para practicar programación en Java y competir en duelos 1v1. Empieza por un ejercicio y compite cuando quieras.</p></div></div>
      <div className="help-layout">
        <nav className="help-index" aria-label="En esta página"><h2>¿Qué necesitas?</h2>{topics.map(([id, label], index) => <a key={id} href={`#${id}`}><span aria-hidden="true">0{index + 1}</span>{label}</a>)}</nav>
        <div className="help-sections">
          <section id="empezar" className="workspace-panel help-section" aria-labelledby="help-start-title" tabIndex={-1}>
            <h2 id="help-start-title">Tu primer envío</h2>
            <ol className="help-steps">
              <li><strong>Elige un ejercicio.</strong> En el catálogo puedes filtrar por dificultad y leer los enunciados sin cuenta.</li>
              <li><strong>Comprueba la entrada y la salida.</strong> Lee qué datos recibes, qué debes imprimir y cómo funcionan los ejemplos.</li>
              <li><strong>Escribe tu solución en Java 21.</strong> Usa una clase <code>Main</code>, sin <code>package</code>, que lea de <code>System.in</code> y escriba en <code>System.out</code>. No añadas mensajes como «Introduce un número» si el enunciado no los pide.</li>
              <li><strong>Envía y revisa el resultado.</strong> Para enviar necesitas iniciar sesión. Puedes corregir el código y volver a intentarlo cuando termine la evaluación.</li>
            </ol>
            <details className="help-question"><summary>¿Cómo es la estructura de un programa?</summary><p>Este ejemplo lee un entero y escribe ese mismo entero. Si recibe <code>7</code>, muestra <code>7</code>. Adapta la lógica a lo que pide cada ejercicio.</p><pre tabIndex={0} aria-label="Ejemplo de estructura Java"><code>{example}</code></pre></details>
            <p className="help-limits">Cada prueba dispone de 2 segundos y 256 MiB de memoria. El código puede ocupar hasta 32 KiB.</p>
            <Link className="primary-button bg-lb-accion text-lb-sobre-accion" to="/ejercicios">Elegir un ejercicio <span aria-hidden="true">→</span></Link>
          </section>

          <section id="resultados" className="workspace-panel help-section" aria-labelledby="help-results-title" tabIndex={-1}>
            <h2 id="help-results-title">Resultados del juez</h2>
            <p>El juez compila tu código y lo ejecuta con ejemplos y pruebas privadas. Superar el ejemplo es un buen comienzo; para obtener una solución aceptada debes superar todas las pruebas.</p>
            <dl className="help-verdicts">{Object.entries(verdictHelp).map(([verdict, description]) => <div key={verdict}><dt>{verdictLabels[verdict]}</dt><dd>{description}</dd></div>)}</dl>
            <p>Los resultados y los mensajes del compilador aparecen junto al editor. En práctica también puedes consultar tus últimos envíos del ejercicio.</p>
          </section>

          <section id="duelos" className="workspace-panel help-section" aria-labelledby="help-duels-title" tabIndex={-1}>
            <h2 id="help-duels-title">Duelos y puntos</h2>
            <details className="help-question"><summary>¿Qué diferencia hay entre casual y clasificatoria?</summary><p>En una sala casual eliges una dificultad y compartes el código con otra persona. También puedes abrir el menú del chat de un amigo y elegir «Retar a duelo». El reto caduca en dos minutos. Los puntos no cambian. En una clasificatoria, «Buscar rival» te empareja automáticamente y el resultado modifica tu puntuación.</p><p>Se buscan primero rivales de puntuación cercana. Si alguno lleva 20 segundos esperando, la búsqueda se amplía a todos los rangos.</p></details>
            <details className="help-question"><summary>¿Cómo pido la revancha o vuelvo a practicar?</summary><p>En Duelos, filtra el historial y pulsa «Ver resumen». «Practicar ejercicio» abre el ejercicio con tu borrador de práctica. Si la partida fue casual, «Revancha» propone al mismo rival otro duelo de igual dificultad. Puede aceptarlo en Duelos durante dos minutos.</p></details>
            <details className="help-question"><summary>¿Quién gana un duelo?</summary><p>Los dos resolvéis el mismo ejercicio, elegido al azar, y empezáis a la vez tras la presentación. No hay límite de tiempo. Gana el primer envío correcto recibido por el servidor; si hay envíos anteriores pendientes, se revisan antes de confirmar el ganador.</p></details>
            <details className="help-question"><summary>¿Cuántos puntos gano o pierdo?</summary><p>Entre rivales con los mismos puntos, una victoria suma 25 y una derrota resta 25. Según la diferencia de puntuación, la cantidad varía entre 5 y 45. Ganar a un rival más fuerte da más puntos; perder contra él resta menos. Tu puntuación nunca baja de cero.</p><p>La práctica y el reto diario cuentan en tus estadísticas, pero no dan puntos de competición. Puedes consultar los rangos y puestos en la <Link className="text-link" to="/clasificacion">clasificación</Link>.</p></details>
            <details className="help-question"><summary>¿Qué ocurre si pierdo la conexión?</summary><p>En clasificatorias tienes 60 segundos para volver desde que se pierde la conexión. Si no regresas, la partida termina: pierdes los puntos de la derrota más 10 de penalización. El rival conectado recibe el 25 % de la recompensa normal, redondeado.</p><p>Si ambos agotáis el plazo, no hay ganador y ambos recibís una penalización. En las salas casuales no hay derrota automática por desconexión ni cambios de puntos.</p></details>
            <details className="help-question"><summary>¿Puedo cancelar o abandonar?</summary><p>Cancelar una búsqueda antes de encontrar rival o una sala que todavía espera jugador no resta puntos. En una partida en curso, abandonar da la victoria al rival; en clasificatorias cuenta como una derrota normal.</p></details>
            <Link className="text-link" to="/duelos">Ir a duelos →</Link>
          </section>

          <section id="cuenta" className="workspace-panel help-section" aria-labelledby="help-account-title" tabIndex={-1}>
            <h2 id="help-account-title">Editor y cuenta</h2>
            <details className="help-question"><summary>¿Dónde se guardan mis borradores y preferencias?</summary><p>El borrador se guarda automáticamente en este navegador, por cuenta y ejercicio o duelo. Para usarlo en otro dispositivo, copia tu código. Las preferencias de Perfil → Editor sí se guardan en la cuenta y se aplican al abrir práctica o duelos desde tus dispositivos.</p><p>Puedes ajustar letra, sangría, sugerencias y distribución de paneles. Pulsa Ctrl+Espacio para abrir sugerencias y Esc seguido de Tab para salir del editor con el teclado.</p></details>
            <details className="help-question"><summary>¿Puedo desactivar los avisos del rival?</summary><p>Sí. En Perfil → Editor desmarca «Mostrar avisos de los envíos del rival» y guarda las preferencias. Sus intentos seguirán disponibles en la actividad del duelo. Los avisos de conexión y del resultado se mantienen.</p></details>
            <details className="help-question"><summary>¿Quién puede ver mi código y mis datos?</summary><p>Durante un duelo se comparten los intentos y veredictos, pero el rival no puede ver tu código. La clasificación muestra alias, foto, puntos y contadores. El correo, el nombre y la biografía quedan en tu cuenta.</p></details>
            <details className="help-question"><summary>¿Cómo mantengo o protejo mi sesión?</summary><p>Al entrar puedes marcar «Mantener la sesión iniciada» para conservarla durante 7 días en ese dispositivo. Sin marcar se usa una sesión del navegador, que algunos navegadores pueden restaurar al recuperar ventanas. En equipos compartidos, cierra sesión al terminar.</p><p>Desde Perfil → Seguridad puedes cambiar la contraseña, cerrar otras sesiones y activar la verificación en dos pasos. Guarda sus códigos de recuperación: cada uno sirve una vez si no tienes el autenticador. La recuperación de contraseña por correo todavía no está disponible.</p></details>
            {user ? <Link className="text-link" to="/cuenta?seccion=editor">Abrir las preferencias del editor →</Link> : <Link className="text-link" to="/iniciar-sesion">Iniciar sesión →</Link>}
          </section>
        </div>
      </div>
    </main>
  </SiteLayout>;
}
