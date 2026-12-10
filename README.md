# LeetBattle

Mi TFG de DAW: una web de retos de programación con modo práctica y duelos 1v1.

Inicio, acceso y registro con React, Vite y Tailwind CSS, API Express y PostgreSQL. La página de inicio incluye una presentación amplia, una tarjeta de reto diario con vista previa del ejemplo y accesos a la práctica, los duelos y la clasificación. El reto se guarda en PostgreSQL; su enunciado y ejemplo se consultan en un diálogo dentro de LeetBattle. Incluye sesión de servidor, persistencia al recargar y cierre de sesión. El tema oscuro es el predeterminado; el selector permite usar el tema claro.

## Arrancar la aplicación

Necesitas Docker Desktop. Para desarrollo con Node en el portátil, instala también Node.js LTS (22.12 o superior; recomendado 24).

Conserva el `.env` existente. Si no existe, copia `.env.example` a `.env` y configura `DB_PASSWORD`. No subas este archivo a Git.

Desde la raíz del repositorio, prepara la base de datos:

```powershell
docker compose up -d --wait db
docker compose exec -T db sh /leetbattle/db/migrar.sh
```

Instala las dependencias una vez y arranca la web y la API:

```powershell
npm install
npm run dev
```

Abre **http://127.0.0.1:5173** o **http://localhost:5173**. En desarrollo, la API admite ambas direcciones en el puerto y protocolo de `APP_ORIGIN`; en producción exige el origen exacto configurado. Mantén la misma dirección al navegar, ya que cada una tiene sus propias cookies de sesión. Pulsa Ctrl+C en la terminal para parar ambos procesos.

- `/`: página de inicio, navegación y reto diario. Al iniciar sesión o registrarte vuelves aquí, salvo si accediste desde un ejercicio: en ese caso vuelves a la práctica.
- `/ejercicios`: catálogo público con búsqueda por nombre o ID, filtro de dificultad y consulta de enunciados y ejemplos dentro de LeetBattle. La búsqueda ignora tildes y mayúsculas; los filtros se conservan en la URL al recargar.
- `/ejercicios/:id`: pantalla de práctica con enunciado, editor Java 21 y borrador por ejercicio y cuenta en este navegador. Con sesión permite enviar soluciones para los nueve ejercicios, consultar el veredicto y recuperar los últimos veinte envíos al recargar. Aplica la migración 011 para habilitar las nuevas baterías.
- `/clasificacion`: clasificación pública por puntos, con búsqueda por alias, filtro de rango, ordenación por puntos, envíos, correctos o usuario y páginas de 20 jugadores. Conserva los filtros en la URL. Con sesión permite consultar jugadores del mismo rango y ver el puesto global y el progreso al siguiente rango. La pestaña Amigos queda indicada como Próximamente.
- `/duelos`: con sesión, crear una sala, unirse mediante un código y recuperar las diez salas más recientes.
- `/duelos/:codigo`: sala de espera y partida 1v1, con ejercicio compartido, editor, envíos y resultado en tiempo real.
- `/iniciar-sesion`: acceso con usuario o correo y contraseña.
- `/registro`: creación de cuenta con usuario, correo y contraseña repetida.
- `/cuenta`: perfil completo con navegación lateral, edición de alias, nombre y biografía, rango y progreso. Las secciones Estadísticas, Seguridad y Editor se conservan en `?seccion=` al recargar.

El avatar de la cabecera compartida abre un menú con el alias, el correo, acceso a la cuenta mediante «Perfil» y «Cerrar sesión». El cierre invalida la sesión de servidor y vuelve al acceso; si falla, el menú muestra el error y permite reintentar. Se puede cerrar con Escape, al pulsar fuera o al salir con Tab, y recorrer sus opciones con las flechas. Sin sesión, ofrece acceso y registro. «Entrar a competir» lleva a Duelos, pasando por el acceso cuando sea necesario.

### Duelos 1v1 mediante salas

Aplica la migración `013_duelos_salas.sql`. El creador elige una dificultad y comparte un código de doce caracteres. El servidor selecciona un ejercicio al azar entre los que tienen evaluación y pruebas privadas; el ejercicio no se revela en la sala de espera. Solo se admite una sala activa por cuenta. Cuando entra el segundo jugador, comienza una presentación de doce segundos sincronizada con la hora de inicio del servidor: primero se muestran los jugadores con foto, rango, puntos y puesto global; después una ruleta vertical muestra los nombres de los ejercicios y se detiene en el elegido por el servidor; por último, una cuenta atrás da paso a la partida. Recargar no reinicia la presentación. La preferencia de movimiento reducido sustituye el desplazamiento por el nombre seleccionado.

Los duelos no tienen límite de tiempo. Gana el jugador cuyo primer envío correcto fue recibido antes por el servidor. Si quedan envíos anteriores pendientes, se espera su evaluación antes de decidir el ganador. El resultado se guarda una sola vez; esta versión no modifica la puntuación. Un envío pendiente por jugador y duelo impide acumular soluciones simultáneas. Práctica y duelos comparten el worker `npm run judge`, que procesa los envíos por orden de recepción. Reinicia el worker al actualizar desde una versión que solo evaluaba práctica.

El creador puede cancelar una sala que espera rival: se elimina junto con su participación y vuelve al listado, sin generar una partida ni un resultado. Las salas canceladas antiguas no aparecen entre las recientes. Las otras pestañas reciben la cancelación y vuelven también al listado. Una vez iniciada la partida, salir por un enlace, Atrás o cerrar sesión pide confirmación; al aceptar se abandona el duelo y gana el rival. Cancelar la confirmación mantiene al jugador en la sala. Si se abre Duelos con una sala activa, se recupera directamente esa sala. Al recargar o cerrar la pestaña, el navegador muestra su aviso de salida; una desconexión o una recarga confirmada permite recuperar la partida y los envíos, sin declarar una derrota por un fallo de conexión. El borrador se guarda por cuenta y sala en ese navegador, separado del de práctica; los ajustes del editor y los paneles se reutilizan del perfil.

WebSocket publica el estado aproximadamente cada segundo y verifica la sesión, su versión de seguridad y la pertenencia a la sala. Comparte las fotos públicas, alias, rangos, puntos, puestos y una actividad común con identificador de intento, autor, fecha y veredicto; el código, los mensajes y los diagnósticos de cada solución siguen siendo privados de su autor. Rechaza orígenes ajenos y conexiones sin sesión. El navegador reconecta automáticamente y consulta también la API cada cinco segundos para recuperar el estado tras una interrupción. Los tiempos se toman del servidor, no del reloj del jugador. En producción, el proxy HTTPS debe permitir el upgrade de `/api/duelos/:codigo/events`.

Durante el duelo, «Así va el duelo» muestra el estado y los intentos de ambos jugadores. Los nuevos envíos y sus cambios de resultado generan avisos flotantes, sin quitar el foco del editor, y quedan en el historial común. Una solución aceptada que espera envíos anteriores se indica como resultado todavía en revisión. Al terminar, un diálogo con «Has ganado el duelo» o «Has perdido el duelo» aparece sobre la página e indica quién ganó y por qué; al cerrarlo queda un resumen permanente y el botón «Ver resultado». El aviso cerrado no vuelve a abrirse automáticamente al recargar en esa pestaña. La presentación y los resultados usan las mismas fotos, insignias, paneles, colores y fuentes del resto de LeetBattle.

La API autenticada ofrece `GET /api/duelos`, `POST /api/duelos` con `{ dificultad }`, `POST /api/duelos/unirse` con `{ codigo }`, `GET /api/duelos/:codigo`, `POST /api/duelos/:codigo/envios` con `{ lenguaje: "java", codigo }` y `POST /api/duelos/:codigo/abandonar`. El socket es solo de lectura; las operaciones pasan por HTTP con las validaciones y protecciones de la API. Las pruebas cubren entradas simultáneas, privacidad, orden de resultados, ausencia de caducidad por tiempo, cancelación, abandono, recarga y una evaluación Docker real con dos navegadores.

### Resolver y evaluar el primer ejercicio

Aplica las migraciones, incluida `008_practica_envios.sql`, con el comando de preparación anterior. Construye el entorno de Java una vez, con Docker Desktop en modo Linux:

```powershell
npm run judge:build
```

Con la web y PostgreSQL arrancados, abre otra terminal **en el equipo anfitrión**, desde la raíz del proyecto:

```powershell
npm run judge
```

Este worker necesita Node, las dependencias de `npm install`, Docker CLI y acceso al PostgreSQL local del `.env`. Se usa también cuando la web y la API están en Docker Compose: el worker se ejecuta en el anfitrión para que Docker pueda montar el JAR temporal. No se monta el socket de Docker en la API ni en el código del jugador. Mantén esta terminal abierta; Ctrl+C detiene el juez cuando acaba el envío actual. No ejecutes el worker mediante `docker compose exec backend`.

En Inicio pulsa «Aceptar reto» y después «Resolver ejercicio», o abre su enunciado desde el catálogo. Puedes leer y escribir sin cuenta. «Iniciar sesión para enviar» vuelve al ejercicio después del acceso o registro y recupera el borrador de invitado si la cuenta no tiene uno propio. La solución debe tener una clase `Main`, sin declaración de paquete, y usar entrada y salida estándar.

El editor incluye resaltado Java, números de línea, cierre de delimitadores, indentación automática, búsqueda y sustitución. Tab añade sangría a una línea o bloque seleccionado y Mayús+Tab la quita. Ctrl+Z deshace, Ctrl+Y o Ctrl+Mayús+Z rehace, Ctrl+/ comenta líneas, Alt+↑/↓ las mueve y Mayús+Alt+↑/↓ las duplica. Mayús+Alt+F reindenta la selección; Ctrl+F busca, Ctrl+H abre la sustitución, Ctrl+S guarda el borrador y Ctrl+Enter envía. El borrador también se guarda automáticamente al escribir. Para salir con el teclado pulsa Esc y después Tab. La selección con ratón se resalta también sobre la línea activa en ambos temas.

Al escribir aparecen sugerencias de palabras Java y nombres usados en el documento. Ctrl+Espacio las abre manualmente y Enter o Tab acepta la seleccionada. Incluye plantillas `for`, `fori`, `foreach`, `sout`, `sysout`, `if`, `ifelse`, `while`, `main`, `psvm` y `trycatch`. También puedes escribir el nombre exacto de una plantilla y pulsar Tab inmediatamente. Tab recorre los campos y Mayús+Tab retrocede; el índice del `for` se edita en sus tres apariciones a la vez. No se sugieren plantillas dentro de comentarios ni cadenas. Estas ayudas son locales: no hay un servidor de lenguaje Java que resuelva tipos o diagnostique errores antes de enviar. En la pantalla está disponible «Atajos y plantillas Java».

La barra «Distribución» permite situar el editor a la izquierda o derecha, o apilar los paneles. Las asas de sus cabeceras permiten arrastrar un panel hasta el otro para intercambiarlos; también se pueden pulsar con ratón, teclado o pantalla táctil. El separador permite ajustar el ancho entre el 30 % y el 70 %, usar las flechas, Inicio y Fin, o equilibrarlo con doble clic. «Restablecer» recupera la distribución inicial. El orden, modo y ancho se guardan por cuenta en este navegador para todos los ejercicios. Cambiarlos conserva el código, la selección y el historial de deshacer del editor. En pantallas de hasta 64 rem, práctica y duelos muestran siempre enunciado, código y resultado, en ese orden, y ocultan las opciones de distribución de escritorio. Al ampliar la ventana se recupera la distribución anterior sin perder el borrador ni el historial del editor.

La API guarda cada envío como `pendiente` y devuelve su ID con HTTP 202. El worker procesa la cola por orden de llegada y conserva en PostgreSQL el veredicto, mensaje, diagnósticos de compilación y fecha de evaluación. Un bloqueo asesor impide iniciar dos workers sobre la misma base; si se interrumpe uno, el siguiente retoma el envío pendiente. Sin worker activo, los envíos siguen guardados en cola. Solo se admite un envío pendiente de práctica por usuario y diez peticiones de envío por minuto y dirección IP.

Cada compilación y cada prueba usan contenedores temporales con usuario sin privilegios, sin red, raíz de solo lectura y límites de CPU, procesos, memoria y salida. El compilador dispone de 12 segundos; cada ejecución de 2 segundos y 256 MiB de memoria de contenedor (heap Java de 128 MiB). El código admite hasta 32 KiB. No se envían al navegador las entradas privadas, las salidas de ejecución ni el código de otros jugadores. Se toleran saltos CRLF y espacios finales, pero se rechazan diferencias en el contenido. Los contenedores y artefactos temporales se eliminan al terminar.

Si no se puede confirmar la eliminación de un contenedor, el worker se detiene con error y conserva el envío pendiente. Revisa los contenedores indicados en el registro y recupera Docker antes de reiniciar `npm run judge`; el siguiente worker retomará el envío sin marcar el resto de la cola como errores internos.

«¡Hola mundo!» se comprueba con los seis valores válidos de entrada, incluido cero. La migración `011_baterias_catalogo.sql` incorpora las pruebas privadas y habilita los otros ocho problemas. Los envíos de práctica actualizan los contadores del catálogo y la clasificación; no otorgan puntos de competición. Los rangos y puntos mantienen sus reglas actuales.

### Baterías de pruebas y nuevos problemas

PostgreSQL almacena las entradas y salidas que utiliza el juez. Para este catálogo son textos pequeños; no hace falta añadir un servicio de almacenamiento. Los generadores, referencias y ejemplos se mantienen por problema en `judge/problems/<clave>/`. El juez y la API no contienen listas de problemas: incorporar otro no requiere modificarlos. Los archivos privados no se incluyen en el frontend ni en la imagen que ejecuta las soluciones.

Cada carpeta contiene `problem.json` (origen e identificador estable, por ejemplo `leetbattle` y `mi-problema` para un ejercicio propio), `generate.mjs` (casos reproducibles con nombre, entrada y salida), `Main.java` (referencia de confianza), `examples.json` (ejemplos públicos) y `mutation.json` (cambios que introducen un error habitual). La clave de carpeta es un entero positivo independiente del ID de PostgreSQL. El generador descubre las carpetas automáticamente y rechaza orígenes duplicados, baterías vacías y casos demasiado grandes. Los casos se agrupan en entradas completas para no iniciar un contenedor por cada dato.

La batería actual cubre todos los números de Kaprekar de 0000 a 9999, todos los números atómicos de 0 a 118, las cuatro cifras de números vampiro, submóviles, empates y decimales, países y controles EAN, canjes con enteros de 64 bits, cambios de semáforo y tolerancia de 0,01 segundos. Los datos adicionales se generan con semillas fijas. Los oráculos JavaScript y las referencias Java usan procedimientos distintos; las comprobaciones también exigen rechazar una solución alterada por problema.

Para añadir un problema:

1. Crea su enunciado y ejemplos públicos mediante una nueva migración, con la evaluación inicialmente desactivada.
2. Añade su carpeta con los cinco archivos anteriores. Define casos límite y una referencia y un error que las pruebas deban detectar.
3. Genera una nueva migración, por ejemplo `node scripts/generar-pruebas.mjs db/migraciones/012_baterias_ampliadas.sql`. No sobrescribas una migración aplicada. El SQL conserva los ejemplos públicos y solo sustituye las baterías privadas de los orígenes incluidos; añade un SHA-256 para comprobar su reproducción.
4. Ejecuta `npm run catalog:check` y `npm run test:catalog` (requiere un JDK con `java` y `javac`). Para comprobar también aislamiento, límites y veredictos reales, ejecuta en PowerShell `$env:CATALOG_DOCKER='1'; npm run test:catalog` con Docker y la imagen del juez disponibles. Después elimina esa variable si quieres volver a la comprobación local.
5. Aplica la migración con `docker compose exec -T db sh /leetbattle/db/migrar.sh` y ejecuta `npm test`. La activación y la carga de las pruebas se realizan en la misma transacción.

La ejecución local solo utiliza las referencias de confianza del repositorio. El código enviado por usuarios siempre pasa por Docker. Si las baterías crecen hasta ocupar muchos megabytes por problema, el siguiente paso será almacenar sus ficheros fuera de PostgreSQL con referencias y hashes en la base. El worker actual procesa una solución cada vez; aumentar el catálogo no implica que haya varios jueces trabajando en paralelo.

La migración `003_inicio_reto_diario.sql` incorpora una adaptación del ejercicio «¡Hola mundo!», número 116 de ¡Acepta el reto!, con el ejemplo público y los cinco casos restantes para cubrir todos los valores de entrada válidos. Se indica su origen sin enlaces externos: toda la navegación de Inicio se mantiene dentro de LeetBattle.

La migración `004_catalogo_ejercicios.sql` incorpora los otros ocho problemas de la referencia visual: «Constante de Kaprekar» (100), «Móviles» (104), «Ventas» (105), «Códigos de barras» (106), «Aprobar química» (111), «Semáforos sin parar» (113), «Chicles de regalo» (121) y «Números vampiro» (125). Proceden del [volumen solicitado de ¡Acepta el reto!](https://aceptaelreto.com/problems/volumes.php?vol=71), cuyo identificador 71 corresponde al Volumen 1. Se guardan enunciados adaptados y ejemplos públicos; la dificultad es una estimación editorial de LeetBattle. Junto al ejercicio 116, forman un catálogo inicial de nueve ejercicios. La columna ID utiliza el identificador de LeetBattle; el número original se indica en el enunciado. Los contadores se calculan sobre `envios`, contando como correctos los de veredicto `aceptado`, sin copiar estadísticas de la fuente. Sus baterías privadas y su evaluación se incorporan en la migración 011.

La migración `005_redaccion_enunciados.sql` revisa los nueve enunciados según [GUIA_ENUNCIADOS.md](GUIA_ENUNCIADOS.md): contexto propio, formato de entrada por líneas, marcas de fin, literales de salida y casos especiales. Reemplaza los ocho ejemplos iniciales del catálogo por ejemplos propios, manteniendo el ejemplo de «¡Hola mundo!» y sus seis pruebas. La interfaz muestra párrafos separados, variables en cursiva y literales en código tanto en el catálogo como en el reto diario. Los campos siguen siendo texto y solo se interpretan esas marcas; no se admite HTML.

La migración `012_enunciados_espanol_neutro.sql` actualiza la redacción de los nueve ejercicios según la guía revisada: español neutro, palabras habituales, datos explicados en su orden de lectura y variables solo cuando ayudan. Conserva los títulos, las reglas, los límites, los ejemplos y las baterías de pruebas.

`retos_diarios` relaciona una fecha con un ejercicio. La API publica el último reto cuya fecha haya llegado en la zona `Europe/Madrid`, mantiene el anterior hasta la siguiente publicación y no devuelve los casos privados. Para programar otro reto, inserta su fecha y su `ejercicio_id` en esa tabla.

La migración `006_clasificacion_amistades.sql` incorpora los rangos. El rango se deriva de `usuarios.puntuacion`: Bronce (0–1.499), Plata (1.500–2.999), Oro (3.000–4.999), Diamante (5.000–7.999) y Maestro (8.000 o más). Los puntos mínimos se mantienen en `rangos` y la API los entrega a la interfaz. El puesto global se calcula antes de filtrar; los empates en puntos comparten puesto y el orden entre ellos es estable por alias e ID. Los contadores proceden de `envios`; únicamente el veredicto `aceptado` cuenta como correcto. La clasificación publica ID, alias, puntuación, contadores, rango, puesto y la URL de la foto de perfil. La tabla muestra esa foto o las iniciales cuando no hay ninguna; si falla la carga, muestra el avatar predeterminado.

La migración `007_retirar_solicitudes_amistad.sql` retira la tabla de solicitudes que había incorporado la migración 006. Se conserva el historial de migraciones aplicadas. El sistema de amigos queda pendiente; no hay gestión ni solicitudes de amistad en la aplicación.

Las insignias usan los diseños originales de `docs/diseno/rangos`, convertidos a WebP de 192 × 154 con transparencia en `frontend/public/rangos`. Se recortan los márgenes vacíos y se mantiene la proporción del dibujo. Para regenerarlas, ejecuta `node scripts/optimizar-rangos.mjs` con el navegador de Playwright instalado; los PNG originales se conservan como fuente y no se descargan en la página.

No hay cuentas ni contraseñas de demostración precargadas: crea una cuenta desde Registro. El usuario utiliza entre 3 y 24 letras, números o guiones bajos, y la contraseña entre 8 y 128 caracteres. Los usuarios y correos son únicos sin distinguir mayúsculas. La recuperación por correo queda pendiente; su enlace informa de esa limitación.

Para conservar las sesiones también al reiniciar la API, añade un `SESSION_SECRET` aleatorio y estable al `.env`. Sin esa variable se genera uno temporal en desarrollo y no se permite activar dos pasos. Puedes generar un valor con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

### Perfil, seguridad y editor

Aplica `009_perfil_usuario.sql` con `docker compose exec -T db sh /leetbattle/db/migrar.sh`. Añade datos opcionales del perfil, preferencias del editor y campos privados de seguridad. El nombre y la biografía solo aparecen en la cuenta propia; el correo se muestra como campo de solo lectura y el alias admite la misma validación y unicidad del registro.

La foto se cambia desde Información personal → Cambiar foto, con vista previa, Guardar foto y Cancelar. Eliminar foto recupera el avatar inicial. Aplica también `010_foto_perfil.sql` con el mismo script de migraciones. Se admiten JPG, PNG y WebP de hasta 2 MiB y 16 megapíxeles, sin animación; el backend comprueba la firma y decodifica la imagen con [Sharp](https://sharp.pixelplumbing.com/api-constructor/), corrige la orientación y la convierte a WebP de 256 × 256 con recorte central, sin conservar metadatos. La foto se guarda en PostgreSQL junto con una versión que cambia en cada sustitución. La cabecera y el perfil se actualizan al guardarla y recuperan la imagen al iniciar sesión o recargar. La ruta del perfil sirve la foto propia con sesión. La clasificación permite ver las fotos de los jugadores sin iniciar sesión mediante una ruta pública por ID y versión; no publica correo, biografía ni datos de seguridad. Las URLs de fotos sustituidas o eliminadas dejan de servir imágenes. No se admiten URLs externas ni SVG. El límite de subida es de diez cambios por minuto y dirección IP. Si usas imágenes Docker existentes, reconstruye el backend y actualiza las dependencias del volumen tras incorporar Sharp, como se indica en la alternativa Docker.

Las estadísticas se calculan sobre los envíos propios: número de intentos, soluciones aceptadas, ejercicios distintos resueltos, errores, desglose de veredictos y dificultad, y diez envíos recientes con acceso al ejercicio. La tasa de acierto excluye pendientes y errores internos del servicio. Los envíos repetidos aceptados cuentan como soluciones, pero el ejercicio solo cuenta una vez como resuelto. La práctica no concede puntos de competición.

En Seguridad puedes cambiar la contraseña, cerrar otras sesiones y activar o desactivar dos pasos. Las operaciones sensibles exigen la contraseña actual y, con dos pasos activo, un código de verificación o recuperación. Cada cambio de seguridad incrementa una versión comprobada en todas las rutas de la API; las otras sesiones dejan de funcionar y la sesión actual se regenera.

La autenticación usa códigos TOTP de seis dígitos con periodos de 30 segundos, según [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238), y admite un periodo de margen a cada lado. En Perfil → Seguridad → Configurar dos pasos, tras verificar la contraseña actual se muestra un QR que puedes escanear desde la aplicación de autenticación del móvil. El backend lo genera localmente con `qrcode`, en PNG con margen blanco, a partir de una URI `otpauth://totp/` con el formato de [Google Authenticator](https://github.com/google/google-authenticator/wiki/Key-Uri-Format): cuenta LeetBattle/correo, emisor LeetBattle, algoritmo SHA1, seis dígitos y periodo de 30 segundos. No se envían la clave ni el QR a servicios externos.

La opción «¿No puedes escanear el QR?» conserva la configuración mediante clave manual. El QR y la clave corresponden a la misma configuración temporal, que caduca en diez minutos y debe confirmarse con un código generado por el autenticador; escanear no activa por sí solo los dos pasos. Al cancelar, el servidor invalida la configuración y una nueva solicitud genera otra clave y otro QR. Se entregan ocho códigos de recuperación descargables una sola vez; cada uno se almacena como hash SHA-256 y solo puede utilizarse una vez. Los códigos TOTP consumidos tampoco pueden repetirse. Al iniciar sesión con dos pasos, la contraseña solo crea un desafío de cinco minutos; hasta completar `POST /api/auth/login/verify` no hay acceso a las rutas privadas. Las pruebas decodifican el PNG con `jsqr` (solo desarrollo) y completan la activación con la clave leída del QR.

Las claves TOTP se cifran con AES-256-GCM usando una clave derivada de `SESSION_SECRET`. Configura un secreto estable de al menos 32 caracteres **antes de activar dos pasos**, consérvalo en los respaldos privados y no lo sustituyas con cuentas 2FA activas: perderlo impide descifrar sus autenticadores. Después de añadirlo al `.env`, recrea la API con `docker compose up -d backend` si usas Compose. El cambio inicial de una clave temporal a una persistente cierra las sesiones anteriores.

En Editor puedes personalizar un espacio de trabajo real con un enunciado de ejemplo y un editor Java editable. Las tarjetas muestran cuatro distribuciones: editor a la derecha, izquierda, arriba (`stacked-left`) o abajo (`stacked`). Puedes arrastrar o pulsar las asas de las cabeceras para intercambiar los paneles y mover el separador para ajustar su ancho entre el 30 % y el 70 %; también funciona con las flechas del teclado. El deslizador de ancho y las tarjetas se mantienen sincronizados con la vista previa. Los controles laterales ajustan al momento la letra (12–24 px), sangría de 2/4/8 espacios, números de línea, ajuste de líneas largas y sugerencias al escribir. Se conserva el código y el historial de deshacer mientras cambias las opciones.

Los ajustes de la vista previa solo se guardan al pulsar Guardar preferencias; no alteran la distribución local de la práctica ni los borradores. Descartar cambios recupera la configuración guardada y Restablecer valores prepara los valores iniciales para guardarlos. Las preferencias se conservan en PostgreSQL por cuenta y se recuperan al abrir un ejercicio desde cualquier navegador. Ctrl+Espacio sigue abriendo sugerencias cuando se desactiva su apertura automática. Los cambios de distribución hechos durante un ejercicio se guardan localmente como ajustes de trabajo; Restablecer vuelve a los valores del perfil. Guardar nuevos valores del perfil sustituye la distribución anterior al abrir otro ejercicio. Los duelos también usan las preferencias del editor de la cuenta.

### Alternativa: todo en Docker

Después de preparar la base de datos y sus migraciones:

```powershell
docker compose --profile app up --build
```

La web usa la misma dirección, **http://127.0.0.1:5173**. El código se monta como volumen para actualizarlo durante el desarrollo; Vite comprueba los cambios por sondeo para detectar también los realizados desde Windows. No ejecutes esta alternativa y `npm run dev` a la vez: usan los mismos puertos. Si cambias las dependencias, reconstruye las imágenes y ejecuta `docker compose run --rm --no-deps backend npm ci` para actualizar el volumen de dependencias; los datos PostgreSQL están en un volumen separado. Para evaluar soluciones, mantén además `npm run judge` activo en el anfitrión, como se explica arriba.

## Cómo está organizada

```text
frontend/
  src/components/   Formulario, cabecera compartida, diálogo de ejercicio, reto diario y cambio de tema
  src/pages/        Inicio, ejercicios, clasificación, acceso, registro y cuenta
  src/api/          Peticiones HTTP de autenticación, ejercicios y clasificación
  src/styles.css    Paletas, tipografía y estilos adaptables
backend/
  src/auth/         Rutas, validación y hashes de contraseñas
  src/ejercicios/   Listado, estadísticas, detalle y reto diario; solo ejemplos públicos
  src/clasificacion/ Puestos globales, rangos, filtros, ordenación y paginación
  src/envios/        Envíos autenticados, validación e historial privado
  src/perfil/        Datos personales, estadísticas, editor y seguridad de la cuenta
  src/app.js        Express, cookies, sesiones y protección de peticiones
  src/config.js     Variables privadas del servidor
  test/             Pruebas de integración con PostgreSQL
db/migraciones/     Esquema versionado, sesiones, ejercicios y rangos
judge/              Worker de cola PostgreSQL y evaluación Java aislada en Docker
docs/diseno/        Mockups de inicio, ejercicios, clasificación, acceso y registro
tests/e2e/          Pruebas de navegador
```

El navegador envía JSON a `/api`. En desarrollo Vite redirige esas peticiones a Express en el puerto 3000. Express valida los datos y consulta PostgreSQL con parámetros. El registro guarda un hash scrypt con salt aleatoria, nunca la contraseña original. El acceso crea una sesión en `sesiones` y devuelve una cookie `HttpOnly`, `SameSite=Lax`, con una duración de siete días. Al salir, se invalida la sesión en el servidor. No se guardan tokens de acceso ni secretos en `localStorage`; se utiliza para el tema, borradores y distribución local de paneles.

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/auth/register` | Crear usuario e iniciar sesión |
| POST | `/api/auth/login` | Verificar credenciales y crear sesión |
| POST | `/api/auth/login/verify` | Completar el acceso con `{ code }` cuando se requiere dos pasos |
| GET | `/api/auth/me` | Recuperar el usuario autenticado |
| POST | `/api/auth/logout` | Invalidar la sesión y borrar la cookie |
| GET / POST | `/api/perfil` | Consultar o editar el perfil propio (`alias`, `nombre`, `biografia`) |
| GET | `/api/perfil/avatar` | Recuperar la foto propia como WebP; 404 si no hay foto |
| POST | `/api/perfil/avatar` | Guardar `{ image: "data:image/png;base64,…" }` (también JPEG/WebP) o eliminar con `{ image: null }` |
| GET | `/api/perfil/estadisticas` | Estadísticas, veredictos, dificultades, rangos y actividad reciente propios |
| POST | `/api/perfil/editor` | Guardar las preferencias del editor |
| POST | `/api/perfil/password` | Cambiar contraseña con `currentPassword`, `password`, `confirmPassword` y `code` si hay 2FA |
| POST | `/api/perfil/2fa/setup` | Crear configuración temporal con `currentPassword`; devuelve `secret` y `qrCode` (PNG en data URL) |
| POST | `/api/perfil/2fa/enable` | Confirmar configuración con `code` y entregar códigos de recuperación |
| POST | `/api/perfil/2fa/cancel` | Invalidar una configuración temporal sin activar dos pasos |
| POST | `/api/perfil/2fa/disable` | Desactivar con `currentPassword` y `code` |
| POST | `/api/perfil/sesiones/cerrar-otras` | Cerrar las otras sesiones con `currentPassword` y `code` si hay 2FA |
| GET | `/api/ejercicios/reto-diario` | Consultar el último reto publicado y sus ejemplos públicos |
| GET | `/api/ejercicios` | Listar ejercicios y sus contadores de envíos y aceptados |
| GET | `/api/ejercicios/:id` | Consultar enunciado, entrada, salida y ejemplos públicos |
| POST | `/api/envios` | Con sesión: guardar `{ ejercicio_id, lenguaje: "java", codigo }` como pendiente y devolver su ID |
| GET | `/api/envios?ejercicio_id=:id` | Con sesión: últimos veinte envíos propios de práctica, sin publicar el código |
| GET | `/api/envios/:id` | Con sesión: consultar el resultado de un envío propio |
| GET | `/api/clasificacion` | Clasificación; parámetros `ambito` (`global`, `mi-rango`), `rango`, `q`, `orden` (`puntos`, `envios`, `correctos`, `usuario`), `direccion` (`asc`, `desc`) y `pagina` |
| GET | `/api/clasificacion/:id/avatar?v=:version` | Foto pública de un jugador; 404 si ya no existe esa versión |

Inter, Space Grotesk y JetBrains Mono se instalan con Fontsource y se sirven desde la aplicación. Las utilidades Tailwind se vinculan a las variables CSS de `AGENTS.md`. Referencias técnicas: [Vite](https://vite.dev/guide/), [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite) y [sesiones de Express](https://expressjs.com/en/resources/middleware/session/).

## Comprobar los cambios

Con PostgreSQL arrancado y las migraciones aplicadas:

```powershell
npm test
npm run build
npm run test:judge
npm run test:e2e
```

Las pruebas de API usan PostgreSQL real dentro de una transacción que se revierte al terminar. Puedes apuntarlas a otra base migrada con `TEST_DATABASE_URL`. `test:judge` necesita Docker y la imagen Java construida. Para `test:e2e` mantén el worker de `npm run judge` activo: incluye envíos reales. Las pruebas de navegador levantan la web si hace falta, crean usuarios con nombres aleatorios y eliminan exclusivamente sus envíos, cuentas y sesiones al terminar. En Windows usan Edge; en otros sistemas instala Chromium con `npx playwright install chromium` o elige un navegador mediante `PLAYWRIGHT_BROWSER_CHANNEL`.

Se comprueban registro, errores, acceso por alias y correo, cookie, recarga, cierre de sesión, validación del servidor y límite de intentos. En navegador se verifican fuentes cargadas, colores calculados, temas, móvil, texto al 200 %, contraseñas y teclado. Las capturas se guardan en `test-results/` (ignorado por Git).

Las pruebas del reto diario verifican los seis valores de entrada del ejercicio, la selección por fecha, la privacidad de los casos de prueba, la ausencia de retos publicados y la recuperación tras un error. En navegador se comprueba también el diálogo del ejercicio, la navegación interna, el retorno del foco y el diseño de Inicio entre 375 y 1916 píxeles en ambos temas.

Las pruebas del catálogo comprueban la carga de los nueve ejercicios y sus ejemplos, los contadores reales, la privacidad del detalle y la validación del ID. En navegador cubren búsqueda sin tildes, filtros conservados al recargar, navegación con teclado, apertura de cada enunciado, retorno del foco, errores con reintento y catálogo vacío. También verifican fuentes cargadas, colores de ambos temas, tamaños entre 375 y 1440 píxeles y texto al 200 %.

Las pruebas de clasificación comprueban puntos, empates, rangos, contadores reales, búsqueda literal, paginación y privacidad, y que las rutas de solicitudes ya no están disponibles. En navegador prueban el puesto y el progreso con una cuenta temporal, la vista de mi rango, el aviso de Amigos pendiente, los filtros persistentes, errores y estados vacíos, teclado, fuentes, temas, móvil y texto al 200 %. Las cuentas temporales se eliminan al terminar.

Las pruebas de práctica verifican sesión, validación del código, cola persistente, duplicados, privacidad, ejercicios pendientes y recuperación de resultados. El juez comprueba soluciones correctas, una que solo supera el ejemplo, compilación, ejecución, bucle infinito, recuperación y aislamiento. En navegador se verifican acceso desde el catálogo y reto, retorno tras autenticarse, borradores, fuentes, ambos temas, móvil, texto al 200 %, teclado, errores y un envío incorrecto corregido hasta obtener aceptación con historial tras recargar.

## Compilación para despliegue

```powershell
npm run build
npm start
```

Express sirve también `frontend/dist`, de modo que web y API comparten origen. En local configura `APP_ORIGIN=http://127.0.0.1:3000` para esta modalidad. El `Dockerfile` incluye una etapa `production` para empaquetar esa misma aplicación. Antes de usarla con `NODE_ENV=production`, configura `SESSION_SECRET` (al menos 32 caracteres), `APP_ORIGIN` con la URL HTTPS real y PostgreSQL. Las cookies de producción requieren HTTPS. Se asume un proxy de confianza delante de Express.

## Preparar la base de datos

Abre Docker Desktop y ejecuta los comandos desde la raíz del repositorio en PowerShell.

Si aún no tienes `.env`, créalo con estas variables y elige tu contraseña local:

```dotenv
DB_PASSWORD=elige_tu_clave_local
DB_PORT=5432
```

`.env` está ignorado por Git. Si ya existe, conserva su configuración.

Arranca PostgreSQL y aplica las migraciones para crear las tablas:

```powershell
docker compose up -d --wait db
docker compose exec -T db sh /leetbattle/db/migrar.sh
docker compose ps db
```

El servicio debe aparecer como `healthy`. Las migraciones ya aplicadas se saltan, así que puedes repetir estos comandos sin perder datos.

## Hacer consultas

Entra en PostgreSQL desde PowerShell:

```powershell
docker compose exec db psql -U leetbattle_dev -d leetbattle
```

Una vez dentro:

```sql
SELECT * FROM usuarios;
\dt
\d envios
\q
```

`\dt` lista las tablas, `\d envios` muestra su estructura y `\q` sale. Las consultas SQL terminan con `;`. La migración del inicio deja precargados el ejercicio 116, sus casos de prueba y su publicación como reto diario.

## Para el día a día

Arrancar:

```powershell
docker compose up -d --wait db
```

Ver logs:

```powershell
docker compose logs --tail 100 db
```

Parar conservando los datos:

```powershell
docker compose stop db
```

Los datos quedan guardados en un volumen de Docker. `docker compose down` también los conserva; **`docker compose down -v` los elimina**.

El esquema está en `db/migraciones` y las pruebas en `db/verificar.sql`. Para cambiar las tablas, añade una nueva migración y ejecuta `migrar.sh`; no edites una que ya se haya aplicado.
