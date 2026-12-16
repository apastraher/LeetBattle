# Funcionamiento de la aplicación

[Índice de documentación](README.md)

## Pantallas

| Ruta | Contenido |
|---|---|
| `/` | Presentación y reto diario. |
| `/ejercicios` | Catálogo, filtros y consulta de enunciados. |
| `/ejercicios/:id` | Práctica con editor y resultados. |
| `/clasificacion` | Puestos, puntos, rangos y contadores. |
| `/ayuda` | Guía pública: primer envío Java, veredictos, duelos, puntos, editor y cuenta; admite enlaces a cada sección. |
| `/amigos` | Solicitudes, amistades, chat privado y retos casuales. |
| `/duelos` | Crear una sala, unirse y consultar el historial de duelos; requiere sesión. |
| `/duelos/:codigo` | Espera, presentación, partida y resultado; solo participantes. |
| `/iniciar-sesion` y `/registro` | Acceso y creación de cuenta. |
| `/cuenta` | Perfil, estadísticas, seguridad y editor. Las secciones se conservan en `?seccion=`. |

La cabecera comparte navegación, selector de tema y menú de cuenta. En móvil la navegación principal se abre con el botón hamburguesa. El menú de perfil permite entrar en la cuenta o cerrar sesión; sin sesión ofrece acceso y registro. Sus controles admiten teclado y Escape. Cambiar de sección en el perfil vuelve al principio de la página y enfoca el contenido, también al usar Atrás o Adelante.

## Ayuda

La ayuda se abre desde la cabecera y el pie de página. Los resultados del editor enlazan directamente a `/ayuda#resultados`. La guía explica las funciones disponibles, las diferencias entre borradores locales y preferencias de cuenta, las reglas de puntuación y las limitaciones actuales del acceso.

## Catálogo y reto diario

Con sesión, el catálogo indica si cada ejercicio está resuelto, intentado o sin intentar. Cuenta los envíos de práctica y de duelos. Un aceptado marca el ejercicio como resuelto aunque se vuelva a intentar. El filtro **Mi progreso** se puede combinar con dificultad y búsqueda. **Por resolver** reúne los ejercicios intentados y sin intentar.

La búsqueda por nombre o ID ignora mayúsculas y tildes; los filtros se conservan en la URL. Cada enunciado se consulta dentro de la web e incluye su origen, ejemplos y acceso a Resolver ejercicio. Los contadores se calculan sobre envíos reales.

`retos_diarios` relaciona una fecha con un ejercicio. Se publica el último cuya fecha haya llegado en `Europe/Madrid`, y se mantiene hasta la siguiente publicación. Para programar otro, inserta su fecha y `ejercicio_id` en esa tabla.

## Práctica y editor

Se puede leer y escribir sin cuenta. Para enviar una solución se exige iniciar sesión; el acceso o registro vuelve al ejercicio y recupera el borrador de invitado si la cuenta no tiene uno propio. Cada solución usa una clase `Main`, sin paquete, con entrada y salida estándar.

El borrador se guarda automáticamente por ejercicio y cuenta en ese navegador. El editor permite mover y redimensionar los paneles sin perder código, selección o historial de deshacer. En pantallas de hasta 64 rem, práctica y duelos muestran siempre **enunciado, código y resultado**; al ampliar la ventana se recupera la distribución de escritorio.

| Atajo | Acción |
|---|---|
| Tab / Mayús+Tab | Añadir o quitar sangría; recorrer campos de plantillas. |
| Ctrl+Espacio | Abrir sugerencias; Enter o Tab acepta y Esc cierra. |
| Ctrl+Z / Ctrl+Mayús+Z | Deshacer y rehacer; Windows también admite Ctrl+Y. |
| Ctrl+/ | Comentar o descomentar líneas. |
| Alt+↑/↓ | Mover líneas; con Mayús se duplican. |
| Mayús+Alt+F | Reindentar la selección. |
| Ctrl+F / Ctrl+H | Buscar y sustituir. |
| Ctrl+S | Guardar el borrador. |
| Ctrl+Enter | Enviar la solución. |
| Esc, después Tab | Salir del editor con el teclado. |

Las sugerencias incluyen palabras Java y nombres del documento, además de plantillas `for`, `fori`, `foreach`, `sout`, `sysout`, `if`, `ifelse`, `while`, `main`, `psvm` y `trycatch`. También se insertan escribiendo el nombre exacto y pulsando Tab. Los campos enlazados se editan juntos; no se ofrecen plantillas dentro de comentarios ni cadenas. Son ayudas locales, sin un servidor de lenguaje que diagnostique errores antes de enviar. La pantalla incluye Atajos y plantillas Java.

El resultado aparece al terminar la evaluación y se conservan los últimos veinte envíos propios del ejercicio. La práctica actualiza los contadores de envíos y correctos, pero no concede puntos de competición.

## Duelos 1v1

El creador elige una dificultad y comparte un código de doce caracteres. El servidor selecciona un ejercicio al azar entre los que tienen evaluación y pruebas privadas; lo oculta hasta que entra el rival. Solo se admite una sala activa por cuenta y un envío pendiente por jugador y duelo.

**Las salas por invitación son casuales:** ganar, perder, rendirse o desconectarse nunca modifica los puntos. Para competir por puntos se utiliza Buscar rival en la partida clasificatoria.

Cuando entra el segundo jugador comienza una presentación de doce segundos: jugadores con foto, rango, puntos y puesto global; ruleta vertical del ejercicio; cuenta atrás e inicio simultáneo. Todo se sincroniza con el servidor. Recargar no reinicia la presentación; el movimiento reducido sustituye la animación por el nombre seleccionado.

- No hay límite de tiempo.
- Gana el primer envío correcto recibido por el servidor. Si quedan envíos anteriores pendientes, se espera su evaluación antes de confirmar el ganador.
- Abandonar da la victoria al rival. Salir por enlaces, Atrás o cerrar sesión pide confirmación; rechazarla mantiene al jugador en la sala.
- Cancelar una sala que espera rival la elimina y devuelve al listado, sin crear un resultado. Las otras pestañas reciben la cancelación.
- Recargar o cerrar la pestaña muestra el aviso nativo de salida. En casual se puede volver sin plazo; las clasificatorias tienen un plazo de reconexión de sesenta segundos.
- Abrir Duelos con una sala activa recupera directamente esa sala. El borrador se guarda por cuenta y sala en ese navegador, separado del de práctica.

Actividad del duelo muestra los intentos y estados de ambos jugadores. Los nuevos envíos y cambios de veredicto generan avisos sin quitar el foco del editor. En Perfil → Editor se pueden desactivar los avisos de envíos del rival; la preferencia se guarda por cuenta y la actividad sigue disponible. Los avisos propios, de conexión y del resultado se conservan. Una solución aceptada que espera envíos anteriores se indica como resultado en revisión.

Al terminar aparece un diálogo con Has ganado el duelo o Has perdido el duelo, ganador, motivo y puntos anteriores y nuevos si es clasificatoria. Cerrarlo deja un resumen permanente y Ver resultado; el aviso cerrado no vuelve a abrirse automáticamente al recargar en esa pestaña. El resultado y sus puntos se guardan una sola vez. Si ambos se desconectan en clasificatoria, se muestra Duelo sin ganador.

### Historial y revancha

El historial de Duelos muestra las partidas terminadas, de diez en diez y con las más recientes primero. Puedes combinar los filtros de modalidad y resultado. Cada fila incluye el alias y la foto actuales del rival, su rango al iniciar esa partida, el ejercicio, la dificultad, la fecha de finalización, la duración y el cambio real de puntos en clasificatorias. Los duelos sin ganador tienen su propio filtro.

**Ver resumen** abre la partida. **Practicar ejercicio** lleva al editor de práctica con su borrador independiente. Al terminar un duelo casual, **Revancha** propone al mismo rival otro duelo sin puntos y de igual dificultad. Se elige otro ejercicio siempre que haya uno disponible. Los dos jugadores pueden ver el aviso en Duelos o en el resultado de una partida casual. Quien recibe la propuesta tiene dos minutos para aceptarla o rechazarla. El emisor puede cancelarla. No se requiere amistad para jugar una revancha.

Cancelar permite volver a enviar la propuesta. Rechazarla impide a ambos jugadores solicitar otra revancha de ese mismo duelo, incluso al recargar. Los avisos de cierre se muestran durante 30 segundos y el rechazo queda visible en el resultado original. Se pueden recibir propuestas de varios rivales. Al comenzar una partida se cancelan automáticamente las demás revanchas pendientes de los dos jugadores y se avisa a los rivales afectados.

### Emparejamiento clasificatorio

Buscar rival incorpora la cuenta a una cola persistida en PostgreSQL. Se priorizan rivales dentro del margen preferente de ambos: empieza en ±250 puntos y aumenta otros 250 cada quince segundos, hasta ±4.000. Si **alguno** de los dos lleva veinte segundos esperando, pueden emparejarse aunque superen ese margen, sin límite de diferencia de puntos. Así, dos únicos jugadores de rangos distintos no esperan varios minutos ni quedan bloqueados por el tope de 4.000. Un jugador nuevo puede incorporarse al rival que ya haya cumplido la espera.

Se elige primero un rival dentro del margen preferente si lo hay; después, la menor diferencia de puntuación y, en igualdad, la mayor espera. La interfaz indica cuándo la búsqueda se amplía a todos los rangos. El sondeo se realiza cada cinco segundos, por lo que la asignación puede llegar en el siguiente sondeo tras cumplir los veinte segundos. No se empareja una cuenta consigo misma ni se permite buscar y participar en una sala casual simultáneamente. La diferencia de nivel sigue determinando los puntos ganados y perdidos.

El ejercicio se elige al azar entre todos los preparados para el juez, sin elegir dificultad. Los dos reciben el mismo ejercicio y la presentación sincronizada habitual. El código identifica la partida, pero no permite incorporarse a ella por invitación.

El navegador renueva la búsqueda cada cinco segundos y la recupera al recargar. Sin presencia durante 45 segundos, la entrada caduca. Cancelarla antes de encontrar rival no resta puntos; si ya hay partida asignada, se abre esa partida. Los enlaces y cerrar sesión permiten cancelar la búsqueda mediante confirmación. Un sondeo atrasado no vuelve a crear una búsqueda cancelada, y su ticket permite recuperar una partida que ya haya terminado.

### Puntuación

La fórmula está centralizada en `backend/src/duelos/rating.js`. Usa una expectativa de victoria de tipo Elo, con una escala adaptada a los rangos existentes, sin un MMR oculto adicional:

```text
expectativa = 1 / (1 + 10 ^ ((puntos_rival - puntos_ganador) / 2000))
premio = limitar(redondear(50 × (1 - expectativa)), 5, 45)
```

Se usan los puntos al empezar la partida. El ganador recibe el premio y el perdedor pierde la misma cantidad, con un mínimo total de cero puntos. Entre iguales son +25/−25. Por ejemplo, un jugador de 2.000 puntos gana 38 al vencer a uno de 3.000; si vence el de 3.000, gana 12. Los rangos y puestos se recalculan a partir de la nueva puntuación. Rendirse tiene el mismo efecto que perder por solución.

La presencia se renueva por HTTP y por los latidos de una conexión WebSocket autenticada. Tras sesenta segundos sin presencia:

- Si el rival sigue conectado, gana el 25 % del premio normal, redondeado y con mínimo de un punto. Quien se desconectó pierde el premio normal más diez puntos adicionales. Entre iguales: +6 y −35.
- Si ambos agotan el plazo, no hay ganador ni premio. Cada uno pierde lo que perdería ante ese rival más diez puntos, sin bajar de cero.
- Una solución aceptada cuyo orden ya permite confirmar ganador tiene prioridad sobre el cierre por desconexión.

El servidor revisa las partidas incluso sin navegadores conectados. Al arrancar de nuevo o recuperarse de una caída de base de datos o una pausa prolongada, concede un plazo nuevo a las partidas activas y descarta las búsquedas antiguas. Los fallos del servicio no generan derrotas automáticas.

## Clasificación

La tabla permite buscar alias, filtrar rangos y ordenar por puntos, envíos, correctos o usuario. Publica veinte jugadores por página y conserva filtros en la URL. Con sesión, Mi rango muestra jugadores del mismo nivel y el progreso al siguiente.

El puesto global se calcula antes de filtrar; los empates en puntos comparten puesto y se ordenan de forma estable por alias e ID. Los contadores proceden de `envios` y solo `aceptado` cuenta como correcto. La foto pública se sustituye por iniciales cuando no hay ninguna, y por el avatar predeterminado si falla la carga.

| Rango | Puntos |
|---|---|
| Bronce | 0–1.499 |
| Plata | 1.500–2.999 |
| Oro | 3.000–4.999 |
| Diamante | 5.000–7.999 |
| Maestro | 8.000 o más |

Los mínimos se mantienen en `rangos` y la API los entrega a la interfaz.

## Amigos y chat

Con sesión, Amigos aparece en la navegación y el menú de perfil. Permite buscar por alias, enviar solicitudes, aceptar o rechazar las recibidas y cancelar las enviadas. Una pareja solo puede tener una solicitud o amistad, también si ambos la envían a la vez. La clasificación de amigos incluye las amistades aceptadas y al propio usuario, conservando el puesto global.

Al seleccionar un amigo se abre el chat privado. Los mensajes se guardan en PostgreSQL, se actualizan cada tres segundos con la pestaña visible y se recuperan al recargar. Se muestran cincuenta mensajes al abrir y se puede consultar el historial anterior. Enter envía; Mayús+Enter añade un salto. El límite es de 2.000 caracteres. Un fallo conserva el texto y permite reintentar sin duplicar el envío. Los borradores se conservan en memoria al cambiar de conversación.

La lista muestra los mensajes sin leer y la cabecera suma mensajes y solicitudes recibidas. La lectura se marca al recuperar los mensajes con el chat visible. En móvil se alterna entre la lista y la conversación con el botón de volver. Eliminar un amigo requiere confirmación y borra la conversación para ambos; se puede volver a solicitar amistad después.

La cabecera del chat agrupa las acciones en un menú de tres puntos: Cerrar chat, Retar a duelo, Reportar chat y Eliminar amigo. El menú admite teclado, Escape y cierre al pulsar fuera. Reportar abre un formulario de motivo y detalles, que adjunta los últimos cincuenta mensajes y guarda el reporte en la base de datos. No permite reportar una conversación vacía ni repetir el reporte del mismo chat. Los mensajes adjuntos al reporte se conservan aunque se elimine la amistad.

**Retar a duelo** permite elegir dificultad y enviar una invitación a una partida casual. El reto aparece como mensaje, cuenta como no leído y caduca a los dos minutos. Solo puede haber uno pendiente entre los dos jugadores. Quien lo envía puede cancelarlo y quien lo recibe puede aceptarlo o rechazarlo. Al aceptar se comprueba de nuevo que ambos están disponibles y empieza la presentación. Mantén abierto el chat para entrar automáticamente. Si has salido, vuelve desde Duelos o usa el enlace del mensaje. Eliminar la amistad borra los retos del chat y conserva las partidas ya creadas.

## Perfil

El perfil permite editar alias, nombre y biografía, cambiar foto, consultar estadísticas y gestionar la [seguridad de la cuenta](seguridad.md). El nombre y la biografía solo se muestran en la cuenta propia; el correo es de solo lectura.

Las estadísticas cuentan intentos, aceptados, ejercicios distintos resueltos, errores, dificultades y los diez envíos más recientes. La tasa de acierto excluye pendientes y errores internos. Repetir un aceptado aumenta el número de soluciones, pero el ejercicio solo cuenta una vez como resuelto. Las barras por dificultad muestran los resueltos sobre el catálogo de cada nivel y enlazan con los ejercicios por resolver.

En Editor se prueban cuatro distribuciones (derecha, izquierda, arriba y abajo), letra de 12–24 px, sangría de 2/4/8 espacios, números de línea, ajuste de líneas largas y sugerencias. El ancho puede variar entre el 30 % y el 70 %, también con teclado. Se conserva lo escrito y el historial de deshacer mientras cambian las opciones.

Guardar preferencias persiste los ajustes en PostgreSQL para práctica y duelos desde cualquier dispositivo. Descartar recupera lo guardado y Restablecer prepara los valores iniciales para guardarlos. La vista previa no cambia los borradores ni la distribución de un ejercicio. Los ajustes hechos durante la práctica se guardan localmente; Restablecer vuelve al perfil. Guardar nuevos valores del perfil sustituye la distribución anterior al abrir otro ejercicio. Ctrl+Espacio sigue funcionando aunque se desactiven las sugerencias automáticas.

## Funciones pendientes

La recuperación de contraseña por correo está pendiente. La interfaz indica esa limitación. El juez evalúa Java; añadir lenguajes requiere ampliar su implementación.
