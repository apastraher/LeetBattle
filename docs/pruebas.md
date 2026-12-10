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

Las pruebas usan PostgreSQL real dentro de transacciones que se revierten al terminar. `TEST_DATABASE_URL` permite apuntarlas a otra base migrada. La configuración de prueba se mantiene fuera del frontend.

Cubren autenticación, cookies y sesiones, unicidad y validación, límites de peticiones, perfil y dos pasos, fotos, catálogo, reto diario, clasificación, privacidad de envíos y duelos. En las salas comprueban concurrencia, pertenencia, cancelación, abandono, ausencia de caducidad por tiempo y orden de resultados.

## Navegador

```powershell
npm run test:e2e
```

Playwright levanta la web si hace falta o reutiliza el servidor de desarrollo existente. Las pruebas crean cuentas con nombres aleatorios y eliminan exclusivamente sus envíos, partidas, cuentas y sesiones al terminar. Mantén `npm run judge` activo: algunos recorridos hacen envíos reales y esperan su evaluación.

En Windows se usa Edge. En otros sistemas instala Chromium con `npx playwright install chromium`, o elige un canal mediante `PLAYWRIGHT_BROWSER_CHANNEL`.

Se verifican navegación, teclado y retorno del foco, errores recuperables, estados vacíos y de carga, fuentes realmente cargadas, colores calculados de ambos temas, móvil y texto al 200 %. Los recorridos específicos incluyen:

- Catálogo: búsqueda sin tildes, filtros en la URL y apertura de los enunciados y ejemplos.
- Inicio: reto publicado, vista previa, acceso al ejercicio y reintento tras un fallo.
- Clasificación: ordenación, paginación, rango personal, fotos públicas y privacidad.
- Práctica: acceso tras autenticarse, borradores, distribución, deshacer, envío incorrecto corregido hasta obtener aceptación e historial tras recargar.
- Perfil: datos, fotos, estadísticas, preferencias y configuración de dos pasos; las pruebas decodifican el QR con `jsqr`.
- Duelos: dos navegadores, presentación, conexión en tiempo real, intentos, ganador persistente, cancelación de salas y confirmación al salir por enlaces, Atrás o cerrar sesión.

Las capturas y trazas se guardan en `test-results/`; los informes, en `playwright-report/`. Ambas carpetas están ignoradas por Git. No copies sus archivos a `docs/diseno/` salvo que una captura tenga una finalidad documental concreta.

## Juez

Las pruebas comprueban soluciones correctas, soluciones que solo superan ejemplos, errores de compilación y ejecución, bucles infinitos, recuperación de pendientes, límites y aislamiento. Las referencias locales del catálogo son código de confianza; el código de usuarios siempre se ejecuta en Docker.
