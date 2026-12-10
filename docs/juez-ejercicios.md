# Juez y ejercicios

[Índice de documentación](README.md)

## Ejecución del juez

El worker comparte la cola de práctica y duelos y procesa los envíos por orden de recepción. Se ejecuta en el anfitrión con Node, dependencias instaladas, Docker CLI y acceso al PostgreSQL configurado en `.env`. La [instalación](instalacion.md) explica su puesta en marcha y la construcción de la imagen Java.

```powershell
npm run judge
```

Mantén la terminal abierta. Ctrl+C detiene el worker cuando acaba el envío actual. Un bloqueo asesor de PostgreSQL impide iniciar dos workers sobre la misma base. Si se interrumpe uno, el siguiente retoma el envío pendiente. Sin worker activo, las soluciones se conservan en cola.

Reinicia el worker al actualizar su código, especialmente desde una versión que solo evaluaba práctica. No lo ejecutes dentro del contenedor de la API: Docker debe poder montar el JAR temporal del anfitrión.

## Límites y aislamiento

| Recurso | Límite |
|---|---|
| Lenguaje | Java 21, clase `Main`, sin declaración de paquete. |
| Código fuente | Hasta 32 KiB, sin caracteres nulos. |
| Compilación | 12 segundos. |
| Ejecución | 2 segundos por prueba. |
| Memoria del contenedor | 256 MiB; heap Java de 128 MiB. |

Cada compilación y prueba usa un contenedor temporal con usuario sin privilegios, sin red, raíz de solo lectura y límites de CPU, procesos, memoria y salida. Ni la API ni los contenedores del jugador reciben el socket de Docker. El código evaluado tampoco recibe credenciales ni acceso a PostgreSQL.

Se toleran saltos CRLF y espacios finales, pero se rechazan diferencias en el contenido. El navegador no recibe entradas privadas, salidas de ejecución ni código ajeno. La base conserva el veredicto, mensaje, diagnósticos de compilación y fecha de evaluación.

Los contenedores y artefactos temporales se eliminan al terminar. Si el worker no puede confirmar la eliminación de un contenedor, se detiene con error y conserva el envío pendiente. Revisa los contenedores indicados en el registro, recupera Docker y reinicia el worker; no conviertas el resto de la cola en errores internos.

La práctica admite un envío pendiente por usuario y diez peticiones de envío por minuto y dirección IP. Los duelos admiten un pendiente por jugador y partida.

## Almacenamiento y estructura de las baterías

PostgreSQL guarda las entradas y salidas que utiliza el juez. Son textos pequeños para el catálogo actual. Los generadores, referencias y ejemplos se mantienen en [judge/problems/](../judge/problems/); la API y el worker no contienen una lista de problemas.

Cada carpeta `judge/problems/<clave>/` contiene:

| Archivo | Función |
|---|---|
| `problem.json` | Origen e identificador estable, por ejemplo `leetbattle` y `mi-problema`. |
| `generate.mjs` | Casos reproducibles con nombre, entrada y salida. |
| `Main.java` | Solución de referencia de confianza. |
| `examples.json` | Ejemplos públicos. |
| `mutation.json` | Cambio que introduce un error habitual que la batería debe detectar. |

La clave de carpeta es un entero positivo independiente del ID de PostgreSQL. El generador descubre las carpetas y rechaza orígenes duplicados, baterías vacías y casos demasiado grandes. Los casos se agrupan en entradas completas para evitar iniciar un contenedor por cada dato.

Los datos adicionales usan semillas fijas. Los oráculos JavaScript y las referencias Java usan procedimientos distintos; las comprobaciones exigen además rechazar una solución alterada por problema. Los archivos privados no se incluyen en el frontend ni en la imagen que ejecuta las soluciones.

## Añadir un problema

1. Redacta el enunciado y los ejemplos según [GUIA_ENUNCIADOS.md](../GUIA_ENUNCIADOS.md). Incorpóralos mediante una migración nueva, con evaluación inicialmente desactivada.
2. Añade la carpeta con los cinco archivos anteriores. Incluye casos límite, una referencia y un error que las pruebas deban detectar.
3. Genera una nueva migración con `scripts/generar-pruebas.mjs`. Elige un número libre; por ejemplo, si el siguiente es 014:

   ```powershell
   node scripts/generar-pruebas.mjs db/migraciones/014_baterias_ampliadas.sql
   ```

   No sobrescribas una migración aplicada. El SQL conserva los ejemplos públicos, sustituye solo las baterías privadas de los orígenes incluidos y añade un SHA-256 para comprobar su reproducción.

4. Ejecuta las comprobaciones de generación y referencias. Para la segunda necesitas un JDK con `java` y `javac`:

   ```powershell
   npm run catalog:check
   npm run test:catalog
   ```

5. Comprueba también los contenedores reales con Docker y la imagen del juez disponibles:

   ```powershell
   $env:CATALOG_DOCKER='1'
   npm run test:catalog
   Remove-Item Env:CATALOG_DOCKER
   ```

6. Aplica la migración y comprueba la API:

   ```powershell
   docker compose exec -T db sh /leetbattle/db/migrar.sh
   npm test
   ```

La carga de las pruebas y la activación se realizan en la misma transacción. La ejecución local solo usa referencias de confianza del repositorio; las soluciones de usuarios siempre pasan por Docker.

## Catálogo inicial

Las migraciones incorporan adaptaciones de nueve ejercicios de ¡Acepta el reto!, con ejemplos propios y origen indicado. El ID de LeetBattle puede diferir del número original. La dificultad es una estimación editorial y los contadores se calculan sobre envíos locales, sin copiar estadísticas de la fuente.

| Número original | Ejercicio |
|---|---|
| 100 | Constante de Kaprekar |
| 104 | Móviles |
| 105 | Ventas |
| 106 | Códigos de barras |
| 111 | Aprobar química |
| 113 | Semáforos sin parar |
| 116 | ¡Hola mundo! |
| 121 | Chicles de regalo |
| 125 | Números vampiro |

Las baterías cubren los seis valores de entrada del saludo, los números de 0000 a 9999 para Kaprekar, números atómicos de 0 a 118, vampiros de cuatro cifras, submóviles, empates y decimales, países y controles EAN, cambios de envoltorios con enteros de 64 bits, y cambios de semáforo con tolerancia de 0,01 segundos. Las migraciones posteriores conservan las reglas al revisar los enunciados en español neutro.

## Crecimiento

Añadir problemas no requiere cambiar la API ni el worker. Si las baterías llegan a ocupar muchos megabytes por problema, se puede trasladar sus ficheros fuera de PostgreSQL y mantener referencias y hashes en la base. El worker actual procesa una solución cada vez; ampliar el catálogo no implica que haya varios jueces trabajando en paralelo.
