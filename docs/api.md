# API

[Índice de documentación](README.md)

La web envía JSON bajo `/api`, en el mismo origen, y usa una cookie de sesión `HttpOnly`. Las rutas privadas responden con `401` si falta una sesión válida. La API valida permisos y datos en el servidor; el navegador no accede directamente a PostgreSQL.

## Autenticación

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/auth/register` | Crear usuario con `alias`, `email`, `password` y `confirmPassword` e iniciar sesión. |
| POST | `/api/auth/login` | Verificar `identifier` (usuario o correo) y `password`; `rememberMe` es un booleano opcional, `false` por defecto. Con `true`, conserva la sesión durante siete días. |
| POST | `/api/auth/login/verify` | Completar el desafío de dos pasos con `{ code }`. |
| GET | `/api/auth/me` | Recuperar el usuario autenticado. |
| POST | `/api/auth/logout` | Invalidar la sesión y borrar la cookie. |

Con dos pasos activo, la contraseña crea un desafío temporal, no una sesión con acceso privado. El cliente completa el acceso con el código del autenticador o uno de recuperación. Consulta [Seguridad](seguridad.md).

## Perfil y seguridad

Todas estas rutas requieren sesión y se limitan a la cuenta propia.

| Método | Ruta | Función o datos |
|---|---|---|
| GET / POST | `/api/perfil` | Consultar o editar `alias`, `nombre` y `biografia`. |
| GET | `/api/perfil/avatar` | Foto propia como WebP; `404` si no hay foto. |
| POST | `/api/perfil/avatar` | Guardar `{ image: "data:image/png;base64,…" }` (también JPEG/WebP) o eliminar con `{ image: null }`. |
| GET | `/api/perfil/estadisticas` | Estadísticas, veredictos, rangos y actividad reciente. En `difficulties`, `total` cuenta ejercicios resueltos y `disponibles` cuenta los del catálogo por dificultad. |
| POST | `/api/perfil/editor` | Guardar preferencias del editor. |
| POST | `/api/perfil/password` | `currentPassword`, `password`, `confirmPassword` y `code` si hay dos pasos. |
| POST | `/api/perfil/2fa/setup` | Crear configuración temporal con `currentPassword`; devuelve `secret` y `qrCode` en PNG como data URL. |
| POST | `/api/perfil/2fa/enable` | Confirmar con `code` y entregar códigos de recuperación. |
| POST | `/api/perfil/2fa/cancel` | Invalidar la configuración temporal. |
| POST | `/api/perfil/2fa/disable` | Desactivar con `currentPassword` y `code`. |
| POST | `/api/perfil/sesiones/cerrar-otras` | Cerrar las otras sesiones con `currentPassword` y `code` si hay dos pasos. |

Las preferencias del editor incluyen `fontSize`, `tabSize`, `lineNumbers`, `lineWrapping`, `autocomplete`, `layout`, `editorWidth` y `rivalNotifications` (booleano, `true` por defecto para los avisos de envíos del rival).

## Ejercicios y práctica

| Método | Ruta | Acceso y función |
|---|---|---|
| GET | `/api/ejercicios/reto-diario` | Público: último reto publicado y sus ejemplos. |
| GET | `/api/ejercicios` | Catálogo y contadores públicos. Con sesión, cada ejercicio incluye el `estado_personal` de la cuenta (`resuelto`, `intentado` o `sin_intentar`). |
| GET | `/api/ejercicios/:id` | Público: enunciado, entrada, salida y ejemplos. |
| POST | `/api/envios` | Con sesión: guardar `{ ejercicio_id, lenguaje: "java", codigo }` como pendiente y devolver el ID con HTTP `202`. |
| GET | `/api/envios?ejercicio_id=:id` | Con sesión: últimos veinte envíos propios de práctica, sin publicar el código. |
| GET | `/api/envios/:id` | Con sesión: resultado de un envío propio. |

Las entradas privadas de las baterías nunca forman parte de las respuestas públicas. Los límites de evaluación y la cola se explican en [Juez y ejercicios](juez-ejercicios.md).

## Clasificación

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/clasificacion` | Clasificación pública, ordenación y filtros. |
| GET | `/api/clasificacion/:id/avatar?v=:version` | Foto pública; `404` si ya no existe esa versión. |

Parámetros de clasificación:

| Parámetro | Valores |
|---|---|
| `ambito` | `global`, `mi-rango` o `amigos`; los dos últimos requieren sesión. |
| `rango` | `bronce`, `plata`, `oro`, `diamante` o `maestro`. |
| `q` | Búsqueda por alias. |
| `orden` | `puntos`, `envios`, `correctos` o `usuario`. |
| `direccion` | `asc` o `desc`. |
| `pagina` | Número de página, con veinte jugadores por página. |

El puesto sigue siendo el global por puntos aunque se aplique otro orden o filtro. Amigos incluye al usuario actual y sus amistades aceptadas.

## Amigos y chat

Todas las rutas requieren sesión. Solo los dos participantes pueden gestionar su relación; aceptar corresponde al destinatario. Leer, enviar y marcar mensajes exige una amistad aceptada.

| Método | Ruta | Función o datos |
|---|---|---|
| GET | `/api/amistades` | Amigos y solicitudes propias, con `amistad_id`, `enviada`, `sin_leer` y fecha del último mensaje. |
| GET | `/api/amistades/resumen` | Cantidades de solicitudes recibidas y mensajes sin leer. |
| GET | `/api/amistades/usuarios?q=:alias` | Buscar de 2 a 64 caracteres literales del alias; hasta veinte usuarios, sin incluirse a uno mismo. |
| POST | `/api/amistades` | Enviar solicitud con `{ usuarioId }`, como cadena decimal. HTTP `409` si ya existe la relación. |
| POST | `/api/amistades/:id/aceptar` | Aceptar una solicitud recibida. |
| DELETE | `/api/amistades/:id` | Rechazar, cancelar o eliminar la amistad; también elimina sus mensajes. Envía `{}` como JSON. |
| GET | `/api/amistades/:id/mensajes` | Últimos cincuenta mensajes en orden cronológico y `hayMas`. `antes=:id` pagina el historial; `despues=:id` recupera nuevos mensajes en orden ascendente. Los dos filtros son excluyentes. |
| POST | `/api/amistades/:id/mensajes` | Enviar `{ contenido, claveCliente }`. Texto de hasta 2.000 caracteres y UUID del intento, reutilizado al reintentar para evitar duplicados. |
| POST | `/api/amistades/:id/leidos` | Marcar lectura con `{ hasta }`, ID de un mensaje existente en esa conversación. La lectura solo avanza. |
| POST | `/api/amistades/:id/reportar` | Reportar una conversación con `{ motivo, detalles }`. Motivo: `acoso`, `spam`, `contenido_inapropiado` u `otro`; detalles opcionales de hasta 1.000 caracteres. Requiere mensajes y una amistad aceptada. HTTP `409` si el usuario ya la reportó. |

El listado de amistades incluye `reportado`, visible únicamente para quien creó ese reporte. La API adjunta los últimos cincuenta mensajes desde PostgreSQL, sin aceptar evidencia aportada por el navegador. Los reportes se almacenan en `reportes_chat` para su consulta administrativa en la base de datos; no existe un panel de moderación ni se envían notificaciones externas.

Las escrituras tienen un límite de sesenta peticiones por minuto y cuenta. El navegador consulta nuevos mensajes cada tres segundos mientras el chat esté visible; la lista se actualiza cada cinco segundos y el contador de la cabecera cada quince. Recuperar mensajes no los marca automáticamente como leídos.

## Duelos

Todas las rutas requieren sesión. La lectura de una sala, sus envíos y su socket exige ser participante.

| Método | Ruta | Función o datos |
|---|---|---|
| GET | `/api/duelos` | Hasta diez salas propias recientes con `modalidad` y estado de la búsqueda en `clasificatoria`; excluye las canceladas. |
| GET | `/api/duelos/historial` | Duelos finalizados de la cuenta en `partidas` y `hayMas`. Diez por página. Filtros opcionales `modalidad` (casual o clasificatoria), `resultado` (victoria, derrota o sin_ganador) y `pagina` desde 1. |
| POST | `/api/duelos/:codigo/revancha` | Envía `{}` para invitar al rival de una partida casual terminada. La API obtiene rival y dificultad de la partida. Se responde con las rutas de invitaciones. |
| GET | `/api/duelos/revanchas` | Revanchas pendientes, código de la revancha activa y avisos de cancelación o rechazo durante 30 segundos. Con `?origen=:codigo` también devuelve el rechazo permanente de ese duelo. `cierre_automatico` indica que se inició otra partida. |
| POST | `/api/duelos` | Crear sala casual con `{ dificultad }`: `facil`, `media` o `dificil`. |
| POST | `/api/duelos/invitaciones` | Envía `{ amistadId, dificultad }` y devuelve el mensaje con su invitación. Requiere amistad aceptada y jugadores disponibles. |
| GET | `/api/duelos/invitaciones/:id` | Estado, hora del servidor, caducidad y código del duelo aceptado. Solo para los dos jugadores. |
| POST | `/api/duelos/invitaciones/:id/:accion` | El emisor puede usar `cancelar` y el destinatario `aceptar` o `rechazar`. Envía `{}`. Al aceptar se crea la partida en la misma transacción. |
| POST | `/api/duelos/unirse` | Unirse a una sala casual con `{ codigo }`. Clasificatorias: HTTP `403`. |
| POST | `/api/duelos/clasificatoria/buscar` | Crear o recuperar la búsqueda y tratar de emparejar. Responde con `buscando`, `ticket`, `creado_en`, `servidor_ahora`, `margen`, `ampliada`, `ampliar_tras` y `reglas`, o con `{ buscando: false, codigo }` si hay partida. |
| POST | `/api/duelos/clasificatoria/presencia` | Renovar una búsqueda existente con `{ ticket }` y tratar de emparejar. No crea entradas si el ticket caducó o se canceló. Recupera la partida asignada aunque haya finalizado. |
| POST | `/api/duelos/clasificatoria/cancelar` | Cancelar la búsqueda propia; acepta `{ ticket }` para evitar cancelar otra posterior. Si ya hay partida asignada devuelve su `codigo`, sin rendirse. |
| GET | `/api/duelos/:codigo` | Estado de la sala propia. |
| POST | `/api/duelos/:codigo/presencia` | Renovar presencia del participante y devolver el estado; no revierte una derrota ya confirmada. |
| POST | `/api/duelos/:codigo/envios` | Enviar `{ lenguaje: "java", codigo }`; responde con HTTP `202`. |
| POST | `/api/duelos/:codigo/abandonar` | Cancelar la espera o abandonar una partida iniciada. |

Una cancelación antes de que entre el rival elimina la sala y responde con `{ cancelado: true, codigo }`. Un abandono de una partida iniciada devuelve su resultado en `duelo`. No se guarda un resultado para una invitación cancelada.

El servidor admite una sala activa por cuenta y dos participantes por sala. No acepta soluciones durante la presentación inicial ni después de finalizar. Las [reglas de la partida](funcionamiento.md#duelos-1v1) describen cómo decide el ganador.

El estado incluye `modalidad` (`casual` o `clasificatoria`), `puntuado_en`, `reglas_puntuacion` y, por jugador, `puntos_antes`, `puntos_despues`, `conectado` y `reconectar_antes`. Los motivos de cierre son `solucion`, `abandono`, `desconexion` o `doble_desconexion`; este último no tiene ganador. Una búsqueda y una sala casual son excluyentes (HTTP `409`).

### WebSocket

`/api/duelos/:codigo/events` es un canal de lectura con sesión, origen y pertenencia verificados. Publica el estado aproximadamente cada segundo y vuelve a comprobar la sesión y su versión de seguridad.

Comparte jugadores, fotos públicas, rangos, puntos, puestos y actividad con autor, fecha y veredicto. Los mensajes y diagnósticos de cada solución siguen siendo privados de su autor. La cancelación se notifica para devolver las otras pestañas al listado.

El navegador reconecta y renueva la presencia por HTTP cada cinco segundos como respaldo. El socket usa ping/pong para conservar la presencia también con pestañas en segundo plano. El proxy de producción debe permitir el upgrade de esta ruta. Las operaciones de crear, unirse, buscar, cancelar, enviar y abandonar se realizan por HTTP.
