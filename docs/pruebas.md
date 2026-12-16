# Pruebas

[Índice de documentación](README.md)

## Comandos y requisitos

Instala las dependencias con `npm ci`. Para las comprobaciones con datos, arranca PostgreSQL y aplica las migraciones según [Instalación](instalacion.md).

| Comando | Comprueba | Requisitos adicionales |
|---|---|---|
| `npm test` | API y persistencia. | PostgreSQL migrado. |
| `npm run build` | Compilación del frontend. | Ninguno. |
| `npm run test:judge` | Cola, veredictos y aislamiento del juez. | PostgreSQL, Docker y `npm run judge:build`. |
| `npm run catalog:check` | Reproducción de las baterías generadas. | Ninguno. |
| `npm run test:catalog` | Generadores, referencias y soluciones alteradas. | JDK con `java` y `javac`; Docker si se activa `CATALOG_DOCKER`. |
| `npm run test:e2e` | Recorridos de navegador. | PostgreSQL, navegador y worker del juez activo para los envíos reales. |

Las instrucciones para ampliar las baterías y activar su comprobación con Docker están en [Juez y ejercicios](juez-ejercicios.md).

## API

Las pruebas usan PostgreSQL real. La mayoría revierte sus transacciones al terminar; las salas casuales usan varias conexiones y eliminan exclusivamente sus cuentas y partidas. Las clasificatorias crean una base temporal, aplican las migraciones y la eliminan al terminar, para que ninguna cuenta pueda emparejarse con jugadores de desarrollo. Requieren que el usuario PostgreSQL pueda crear bases, como el usuario local de Compose. `TEST_DATABASE_URL` permite apuntar las pruebas que lo admiten a otra base migrada, y sirve de conexión administrativa para las bases temporales. La configuración de prueba se mantiene fuera del frontend.

Cubren autenticación, cookies y sesiones, unicidad y validación, límites de peticiones, perfil y dos pasos, fotos, catálogo, reto diario, clasificación, privacidad de envíos y duelos. En las salas comprueban concurrencia, pertenencia, cancelación, abandono, ausencia de caducidad por tiempo y orden de resultados.

Las clasificatorias comprueban el emparejamiento concurrente, exclusión de salas casuales y búsquedas, preferencia por rivales cercanos, apertura a cualquier rango tras veinte segundos (también con un rival recién llegado o con más de 4.000 puntos de diferencia), tickets y cancelaciones, recuperación de partidas ya terminadas, cálculo según rival, puntuación única, reconexión, desconexión simple y doble, suelo cero y recuperación tras reiniciar la API. Se simula el paso del tiempo en registros de prueba para no esperar un minuto por escenario.

Las amistades usan una base temporal para comprobar solicitudes cruzadas simultáneas, aceptación, rechazo y cancelación, privacidad del chat, reintentos sin duplicados, historial paginado, lecturas sin retroceso, clasificación de amigos y eliminación simultánea con un envío. No modifican las relaciones de desarrollo.

Los reportes comprueban permisos, motivos y longitudes, evidencia obtenida del servidor, límite de cincuenta mensajes, ausencia de duplicados concurrentes y conservación tras eliminar la amistad. En navegador se comprueban el menú con teclado y fuera de foco, reportes con reintento, confirmación de eliminación y cabecera móvil con alias largo y texto ampliado.

## Navegador

```powershell
npm run test:e2e
```

Playwright levanta la web si hace falta o reutiliza el servidor de desarrollo existente. Las pruebas crean cuentas con nombres aleatorios y eliminan exclusivamente sus envíos, partidas, cuentas y sesiones al terminar. Mantén `npm run judge` activo: algunos recorridos hacen envíos reales y esperan su evaluación.

El recorrido de clasificatorias levanta además su API y Vite en puertos libres con una base temporal propia. No envía búsquedas a la web de desarrollo ni necesita el worker para comprobar rendición y desconexión.

En Windows se usa Edge. En otros sistemas instala Chromium con `npx playwright install chromium`, o elige un canal mediante `PLAYWRIGHT_BROWSER_CHANNEL`.

Se verifican navegación, teclado y retorno del foco, errores recuperables, estados vacíos y de carga, fuentes realmente cargadas, colores calculados de ambos temas, móvil y texto al 200 %. Los recorridos específicos incluyen:

- Catálogo: búsqueda sin tildes, filtros en la URL y apertura de los enunciados y ejemplos.
- Inicio: reto publicado, vista previa, acceso al ejercicio y reintento tras un fallo.
- Ayuda: guía pública, preguntas con teclado, enlaces a secciones y acceso desde los resultados, temas y texto ampliado.
- Clasificación: ordenación, paginación, rango personal, fotos públicas y privacidad.
- Amigos: dos cuentas, solicitud y aceptación, chat persistente, texto literal, reintento tras perder la respuesta de un envío, mensajes sin leer, eliminación confirmada, ambos temas, móvil y texto al 200 %.
- Práctica: acceso tras autenticarse, borradores, distribución, deshacer, envío incorrecto corregido hasta obtener aceptación e historial tras recargar.
- Perfil: datos, fotos, estadísticas, preferencias, avisos del rival y vuelta al inicio al cambiar de sección o usar Atrás; configuración de dos pasos con QR decodificado con `jsqr`.
- Duelos: dos navegadores, presentación, conexión en tiempo real, intentos, ganador persistente, cancelación de salas y confirmación al salir por enlaces, Atrás o cerrar sesión.
- Retos y revancha en `challenges.spec.js`. Dos cuentas envían y aceptan un reto, consultan el resultado, abren el ejercicio en práctica, filtran el historial y entran en otra partida casual.
- Clasificatorias: dos navegadores, búsqueda recuperada tras recargar, cancelación, emparejamiento automático, rendición, desconexión del navegador rival y desglose de puntos persistente, móvil y tema claro con texto al 200 %.

Las capturas y trazas se guardan en `test-results/`; los informes, en `playwright-report/`. Ambas carpetas están ignoradas por Git. No copies sus archivos a `docs/diseno/` salvo que una captura tenga una finalidad documental concreta.

## Juez

Las pruebas comprueban soluciones correctas, soluciones que solo superan ejemplos, errores de compilación y ejecución, bucles infinitos, recuperación de pendientes, límites y aislamiento. Las referencias locales del catálogo son código de confianza; el código de usuarios siempre se ejecuta en Docker.
