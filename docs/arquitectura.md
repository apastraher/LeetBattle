# Arquitectura

[Índice de documentación](README.md)

## Componentes

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React, Vite y Tailwind CSS | Pantallas, navegación, editor Java, preferencias y avisos. |
| API | Node.js y Express | Validación, sesiones, permisos, ejercicios, envíos y duelos. |
| Base de datos | PostgreSQL | Usuarios, sesiones, ejercicios, pruebas, envíos y partidas. |
| Juez | Worker Node y contenedores Java 21 | Recuperar envíos de la cola, compilar y evaluar con límites. |

El navegador usa HTTP bajo `/api`; en desarrollo Vite redirige esas peticiones a Express en el puerto 3000. Los duelos añaden un canal WebSocket de lectura. Las operaciones que cambian datos siguen pasando por HTTP.

PostgreSQL y sus credenciales pertenecen al servidor y al worker. El código de los jugadores se ejecuta en contenedores sin acceso a la base, los secretos o el socket de Docker.

## Organización del código

```text
frontend/
  public/              Imágenes y otros recursos estáticos que sirve la web
  src/api/             Peticiones HTTP
  src/components/      Componentes compartidos, editor y componentes de duelos
  src/hooks/           Hooks compartidos
  src/pages/           Pantallas
  src/styles.css       Punto de entrada de Tailwind y de las hojas de estilos
  src/styles/          Tema, estilos compartidos y hojas por funcionalidad
backend/
  src/auth/            Registro, acceso, sesiones y validación
  src/ejercicios/      Catálogo, detalle y reto diario
  src/clasificacion/   Puestos, rangos, filtros y fotos públicas
  src/envios/          Validación e historial privado de envíos
  src/perfil/          Perfil, preferencias y seguridad
  src/duelos/          Salas, participantes, resultados y WebSocket
  src/amistades/       Solicitudes, amistades y mensajes privados
  src/app.js           Express y protección de peticiones
  src/config.js        Configuración privada
  test/                Pruebas de API con PostgreSQL
db/migraciones/        Esquema y datos versionados
judge/                 Worker, ejecución aislada y pruebas del juez
judge/problems/        Generadores, referencias y ejemplos por ejercicio
scripts/               Herramientas de generación y mantenimiento
tests/e2e/             Pruebas de navegador
docs/                  Documentación técnica y referencias de diseño
```

## Flujo de evaluación

1. El navegador envía una solución Java a la API.
2. Express valida la sesión, el ejercicio, los límites del código y los permisos. Guarda el envío como `pendiente` y responde con su ID.
3. El worker recupera los pendientes por orden de recepción y evalúa cada solución fuera del proceso de Express.
4. PostgreSQL conserva el veredicto, mensaje, diagnósticos y fecha de evaluación.
5. La práctica consulta sus resultados; los duelos reciben también el estado por WebSocket.

El servidor determina el inicio y el ganador del duelo. Una solución aceptada posterior espera a los envíos anteriores pendientes antes de cerrar la partida. El resultado se guarda una sola vez.

`duelos/matchmaking.js` gestiona la cola de clasificatorias y `duelos/rating.js` centraliza la fórmula de puntos. Las operaciones de duelos comparten un bloqueo transaccional asesor de PostgreSQL `(176215, 3)`, distinto del de migraciones y del worker. Así se serializan altas, emparejamientos y cierres, adecuados al volumen de este proyecto. El cierre y los cambios de puntos son atómicos; una transición ya finalizada no vuelve a puntuar. Las invitaciones mantienen la modalidad casual.

La API mantiene una revisión periódica independiente de los clientes para resolver partidas y desconexiones. Antes de aceptar peticiones tras arrancar concede una nueva gracia de reconexión y elimina búsquedas previas. La presencia y las asignaciones se conservan en PostgreSQL; el navegador no decide las penalizaciones.

Las amistades y sus mensajes usan HTTP con consultas periódicas. Los bloqueos de fila serializan aceptación, envío, lectura y eliminación por amistad. El índice único de pareja evita solicitudes cruzadas duplicadas; cada mensaje incorpora una clave de cliente para que reintentar no cree otro envío. Eliminar la amistad borra sus mensajes en cascada y revoca el acceso al chat.

## Persistencia y datos públicos

La cookie de sesión identifica una sesión de servidor guardada en PostgreSQL. `localStorage` conserva el tema, borradores y ajustes locales de paneles; no contiene credenciales de acceso. Las preferencias de la cuenta se guardan en la base de datos y se recuperan desde otros dispositivos.

El catálogo y la clasificación son públicos. Los casos privados, el código de los envíos y los diagnósticos de otros jugadores no se publican. En los duelos solo se comparte la actividad necesaria para seguir la partida. Consulta los detalles en [API](api.md) y [Seguridad](seguridad.md).

## Reglas para ampliar el proyecto

- Cambia el esquema mediante nuevas migraciones; no sobrescribas una ya aplicada.
- Añade ejercicios con el procedimiento de [Juez y ejercicios](juez-ejercicios.md). No introduzcas listas de IDs en la API o el worker.
- Mantén la decisión sobre permisos, tiempos y resultados en el servidor.
- Aplica la guía visual de [AGENTS.md](../AGENTS.md). Inter, Space Grotesk y JetBrains Mono se sirven localmente mediante Fontsource; los componentes y Tailwind comparten variables CSS.

La configuración del entorno está en [Instalación](instalacion.md); el comportamiento de cada pantalla y las funciones pendientes están en [Funcionamiento](funcionamiento.md).
