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

- `/`: página de inicio, navegación y reto diario. Al iniciar sesión o registrarte vuelves aquí.
- `/ejercicios`: catálogo público con búsqueda por nombre o ID, filtro de dificultad y consulta de enunciados y ejemplos dentro de LeetBattle. La búsqueda ignora tildes y mayúsculas; los filtros se conservan en la URL al recargar.
- `/clasificacion`: clasificación pública por puntos, con búsqueda por alias, filtro de rango, ordenación por puntos, envíos, correctos o usuario y páginas de 20 jugadores. Conserva los filtros en la URL. Con sesión permite consultar jugadores del mismo rango y ver el puesto global y el progreso al siguiente rango. La pestaña Amigos queda indicada como Próximamente.
- `/iniciar-sesion`: acceso con usuario o correo y contraseña.
- `/registro`: creación de cuenta con usuario, correo y contraseña repetida.
- `/cuenta`: muestra el alias y permite cerrar la sesión. Se recupera también al recargar.

El avatar de la cabecera compartida por Inicio, Ejercicios y Clasificación abre un menú con el alias, el correo, acceso a la cuenta existente mediante «Perfil» y «Cerrar sesión». El cierre invalida la sesión de servidor y vuelve al acceso; si falla, el menú muestra el error y permite reintentar. Se puede cerrar con Escape, al pulsar fuera o al salir con Tab, y recorrer sus opciones con las flechas. Sin sesión, ofrece acceso y registro. Los duelos muestran un aviso de próxima disponibilidad; el envío de soluciones queda pendiente. «Entrar a competir» lleva al acceso cuando no hay sesión.

La migración `003_inicio_reto_diario.sql` incorpora una adaptación del ejercicio «¡Hola mundo!», número 116 de ¡Acepta el reto!, con el ejemplo público y los cinco casos restantes para cubrir todos los valores de entrada válidos. Se indica su origen sin enlaces externos: toda la navegación de Inicio se mantiene dentro de LeetBattle.

La migración `004_catalogo_ejercicios.sql` incorpora los otros ocho problemas de la referencia visual: «Constante de Kaprekar» (100), «Móviles» (104), «Ventas» (105), «Códigos de barras» (106), «Aprobar química» (111), «Semáforos sin parar» (113), «Chicles de regalo» (121) y «Números vampiro» (125). Proceden del [volumen solicitado de ¡Acepta el reto!](https://aceptaelreto.com/problems/volumes.php?vol=71), cuyo identificador 71 corresponde al Volumen 1. Se guardan enunciados adaptados y ejemplos públicos; la dificultad es una estimación editorial de LeetBattle. Junto al ejercicio 116, forman un catálogo inicial de nueve ejercicios. La columna ID utiliza el identificador de LeetBattle; el número original se indica en el enunciado. Los contadores se calculan sobre `envios`, contando como correctos los de veredicto `aceptado`, sin copiar estadísticas de la fuente. Los ejercicios nuevos tienen ejemplos públicos, pero todavía no tienen una batería privada para evaluación.

La migración `005_redaccion_enunciados.sql` revisa los nueve enunciados según [GUIA_ENUNCIADOS.md](GUIA_ENUNCIADOS.md): contexto propio, formato de entrada por líneas, marcas de fin, literales de salida y casos especiales. Reemplaza los ocho ejemplos iniciales del catálogo por ejemplos propios, manteniendo el ejemplo de «¡Hola mundo!» y sus seis pruebas. La interfaz muestra párrafos separados, variables en cursiva y literales en código tanto en el catálogo como en el reto diario. Los campos siguen siendo texto y solo se interpretan esas marcas; no se admite HTML.

`retos_diarios` relaciona una fecha con un ejercicio. La API publica el último reto cuya fecha haya llegado en la zona `Europe/Madrid`, mantiene el anterior hasta la siguiente publicación y no devuelve los casos privados. Para programar otro reto, inserta su fecha y su `ejercicio_id` en esa tabla.

La migración `006_clasificacion_amistades.sql` incorpora los rangos. El rango se deriva de `usuarios.puntuacion`: Bronce (0–1.499), Plata (1.500–2.999), Oro (3.000–4.999), Diamante (5.000–7.999) y Maestro (8.000 o más). Los puntos mínimos se mantienen en `rangos` y la API los entrega a la interfaz. El puesto global se calcula antes de filtrar; los empates en puntos comparten puesto y el orden entre ellos es estable por alias e ID. Los contadores proceden de `envios`; únicamente el veredicto `aceptado` cuenta como correcto. La clasificación solo publica ID, alias, puntuación, contadores, rango y puesto.

La migración `007_retirar_solicitudes_amistad.sql` retira la tabla de solicitudes que había incorporado la migración 006. Se conserva el historial de migraciones aplicadas. El sistema de amigos queda pendiente; no hay gestión ni solicitudes de amistad en la aplicación.

Las insignias usan los diseños originales de `docs/diseno/rangos`, convertidos a WebP de 192 × 154 con transparencia en `frontend/public/rangos`. Se recortan los márgenes vacíos y se mantiene la proporción del dibujo. Para regenerarlas, ejecuta `node scripts/optimizar-rangos.mjs` con el navegador de Playwright instalado; los PNG originales se conservan como fuente y no se descargan en la página.

No hay cuentas ni contraseñas de demostración precargadas: crea una cuenta desde Registro. El usuario utiliza entre 3 y 24 letras, números o guiones bajos, y la contraseña entre 8 y 128 caracteres. Los usuarios y correos son únicos sin distinguir mayúsculas. La recuperación por correo queda pendiente; su enlace informa de esa limitación.

Para conservar las sesiones también al reiniciar la API, añade un `SESSION_SECRET` aleatorio y estable al `.env`. Sin esa variable se genera uno temporal en desarrollo. Puedes generar un valor con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

### Alternativa: todo en Docker

Después de preparar la base de datos y sus migraciones:

```powershell
docker compose --profile app up --build
```

La web usa la misma dirección, **http://127.0.0.1:5173**. El código se monta como volumen para actualizarlo durante el desarrollo. No ejecutes esta alternativa y `npm run dev` a la vez: usan los mismos puertos. Si cambias las dependencias, reconstruye las imágenes y ejecuta `docker compose run --rm --no-deps backend npm ci` para actualizar el volumen de dependencias; los datos PostgreSQL están en un volumen separado.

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
  src/app.js        Express, cookies, sesiones y protección de peticiones
  src/config.js     Variables privadas del servidor
  test/             Pruebas de integración con PostgreSQL
db/migraciones/     Esquema versionado, sesiones, ejercicios y rangos
docs/diseno/        Mockups de inicio, ejercicios, clasificación, acceso y registro
tests/e2e/          Pruebas de navegador
```

El navegador envía JSON a `/api/auth`. En desarrollo Vite redirige esas peticiones a Express en el puerto 3000. Express valida los datos y consulta PostgreSQL con parámetros. El registro guarda un hash scrypt con salt aleatoria, nunca la contraseña original. El acceso crea una sesión en `sesiones` y devuelve una cookie `HttpOnly`, `SameSite=Lax`, con una duración de siete días. Al salir, se invalida la sesión en el servidor. No se guardan tokens de acceso en `localStorage`; solo la preferencia de tema.

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/auth/register` | Crear usuario e iniciar sesión |
| POST | `/api/auth/login` | Verificar credenciales y crear sesión |
| GET | `/api/auth/me` | Recuperar el usuario autenticado |
| POST | `/api/auth/logout` | Invalidar la sesión y borrar la cookie |
| GET | `/api/ejercicios/reto-diario` | Consultar el último reto publicado y sus ejemplos públicos |
| GET | `/api/ejercicios` | Listar ejercicios y sus contadores de envíos y aceptados |
| GET | `/api/ejercicios/:id` | Consultar enunciado, entrada, salida y ejemplos públicos |
| GET | `/api/clasificacion` | Clasificación; parámetros `ambito` (`global`, `mi-rango`), `rango`, `q`, `orden` (`puntos`, `envios`, `correctos`, `usuario`), `direccion` (`asc`, `desc`) y `pagina` |

Inter, Space Grotesk y JetBrains Mono se instalan con Fontsource y se sirven desde la aplicación. Las utilidades Tailwind se vinculan a las variables CSS de `AGENTS.md`. Referencias técnicas: [Vite](https://vite.dev/guide/), [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite) y [sesiones de Express](https://expressjs.com/en/resources/middleware/session/).

## Comprobar los cambios

Con PostgreSQL arrancado y las migraciones aplicadas:

```powershell
npm test
npm run build
npm run test:e2e
```

Las pruebas de API usan PostgreSQL real dentro de una transacción que se revierte al terminar. Puedes apuntarlas a otra base migrada con `TEST_DATABASE_URL`. Las pruebas de navegador levantan la aplicación si hace falta, crean un usuario con un nombre aleatorio y eliminan exclusivamente ese usuario y sus sesiones al terminar. En Windows usan Edge; en otros sistemas instala Chromium con `npx playwright install chromium` o elige un navegador mediante `PLAYWRIGHT_BROWSER_CHANNEL`.

Se comprueban registro, errores, acceso por alias y correo, cookie, recarga, cierre de sesión, validación del servidor y límite de intentos. En navegador se verifican fuentes cargadas, colores calculados, temas, móvil, texto al 200 %, contraseñas y teclado. Las capturas se guardan en `test-results/` (ignorado por Git).

Las pruebas del reto diario verifican los seis valores de entrada del ejercicio, la selección por fecha, la privacidad de los casos de prueba, la ausencia de retos publicados y la recuperación tras un error. En navegador se comprueba también el diálogo del ejercicio, la navegación interna, el retorno del foco y el diseño de Inicio entre 375 y 1916 píxeles en ambos temas.

Las pruebas del catálogo comprueban la carga de los nueve ejercicios y sus ejemplos, los contadores reales, la privacidad del detalle y la validación del ID. En navegador cubren búsqueda sin tildes, filtros conservados al recargar, navegación con teclado, apertura de cada enunciado, retorno del foco, errores con reintento y catálogo vacío. También verifican fuentes cargadas, colores de ambos temas, tamaños entre 375 y 1440 píxeles y texto al 200 %.

Las pruebas de clasificación comprueban puntos, empates, rangos, contadores reales, búsqueda literal, paginación y privacidad, y que las rutas de solicitudes ya no están disponibles. En navegador prueban el puesto y el progreso con una cuenta temporal, la vista de mi rango, el aviso de Amigos pendiente, los filtros persistentes, errores y estados vacíos, teclado, fuentes, temas, móvil y texto al 200 %. Las cuentas temporales se eliminan al terminar.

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
