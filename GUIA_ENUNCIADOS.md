# Cómo redactar ejercicios de programación para LeetBattle

Aplica esta guía al crear o revisar un ejercicio en castellano. El lector debe poder explicar qué tiene que calcular, escribir una entrada válida y predecir la salida exacta antes de empezar a programar.

## Criterio de redacción

Describe la situación como se la explicarías a un compañero. En cuanto llegues a la entrada y la salida, describe lo que aparece en el fichero o en la pantalla. Usa el presente, palabras corrientes y un mismo nombre para cada concepto. Una frase breve basta si el ejercicio es sencillo.

Por ejemplo, en **Hola mundo**, cambia «Recibirás un entero n en una sola línea. Su valor estará entre 0 y 5, ambos incluidos, y determinará el número de saludos» por:

> La única línea contiene un entero *n* (0 ≤ *n* ≤ 5) que indica cuántos saludos se escriben.

El lector conoce el formato, los límites y el significado de *n* en el orden en que los necesita. La expresión «cuántos saludos se escriben» también le dice qué cuenta ese entero. Si hay varios datos con significados distintos, repártelos en dos frases.

## Estructura de un ejercicio

1. **Título y planteamiento.** Usa un título reconocible. Presenta solo el contexto que ayude a entender las reglas y termina con un objetivo concreto. Por ejemplo, «¿Qué jugador consiguió primero la puntuación más alta?». En un ejercicio de una línea puedes ir directamente al objetivo. Reserva las pistas sobre algoritmos para una ayuda aparte si se solicita.
2. **Entrada.** Describe los datos en el orden de lectura. Indica qué contiene cada línea, qué representa cada valor y cuáles son sus límites. Si una línea contiene varios datos, especifica su orden y el separador cuando importe. En una lista, aclara cuántos elementos se leen y si ocupan una línea o varias. Usa *n* para una variable y código en línea para un valor literal como `FIN`.
3. **Salida.** Indica qué se escribe, cuántas veces y en qué orden. Si se espera texto, reproduce el literal exacto entre comillas de código, con sus mayúsculas, tildes y signos. Define el desempate, el redondeo o el resultado vacío cuando puedan cambiar la respuesta. Distingue entre «no se escribe ninguna línea» y «se escribe una línea vacía».
4. **Entrada de ejemplo y Salida de ejemplo.** Usa dos bloques de texto independientes, sin comentarios dentro. Elige datos pequeños que muestren la regla que más dudas pueda generar. Si hace falta explicar un resultado, hazlo después de los bloques. Conserva los títulos y ejemplos en los campos equivalentes si la plataforma ya los muestra.

### Cuando hay varios casos

Describe primero cómo se reconoce un caso y cuándo se termina la lectura. Usa la variante que corresponda al ejercicio:

| Formato real | Ejemplo de redacción |
| --- | --- |
| Número de casos al principio | «La primera línea contiene el número de partidas. Cada partida ocupa las dos líneas siguientes…» |
| Marca de fin | «Cada línea contiene una puntuación. El valor −1 marca el final y no genera ninguna salida». |
| Hasta el fin del archivo | «Cada línea contiene una partida. Se procesan todas las líneas hasta el final del archivo». |

Después precisa qué salida corresponde a **cada** caso. Comprueba qué cuenta cada número: el número de partidas, el número de jugadores de una partida y una puntuación son datos distintos.

## Ejemplo completo de LeetBattle

### Primera ronda con récord

Al terminar una partida, una jugadora quiere saber en qué ronda consiguió su mejor puntuación. Si la alcanzó varias veces, se queda con la primera de esas rondas.

#### Entrada

La primera línea contiene un entero *n* (1 ≤ *n* ≤ 100), el número de rondas. La segunda contiene *n* puntuaciones separadas por espacios, en el orden en que se jugaron las rondas. Cada puntuación es un entero entre 0 y 1 000, ambos incluidos.

#### Salida

Se escribe una línea con el número de la primera ronda en la que se alcanzó la puntuación más alta. Las rondas se numeran a partir de 1.

#### Entrada de ejemplo

```text
5
4 9 2 9 7
```

#### Salida de ejemplo

```text
2
```

La puntuación más alta es 9. Aparece en las rondas 2 y 4, así que la respuesta es 2.

## Antes de entregar el enunciado

- Si revisas un ejercicio existente, contrasta el texto con su especificación, sus ejemplos y las pruebas disponibles. Conserva sus límites, literales y reglas. Si dos fuentes se contradicen o falta una decisión que cambia la respuesta, señala el punto concreto para que el autor lo resuelva.
- Lee la entrada siguiendo solo las instrucciones escritas. Comprueba a mano la salida del ejemplo y un caso límite válido. En **Hola mundo**, si *n* vale 0, deben producirse cero líneas de saludo.
- Relee el texto como participante. Sustituye expresiones como «procesa los datos adecuadamente» por la operación concreta. Elimina las frases que solo anuncian lo que ya dice el encabezado.

## Referencias de estilo

Toma como referencia la organización y la precisión de Acepta el Reto. Escribe para LeetBattle historias, frases y ejemplos propios.

- [Índice indicado para el proyecto](https://aceptaelreto.com/problems/volumes.php/?vol=71)
- [¡Hola mundo!](https://aceptaelreto.com/problem/statement.php?id=116) muestra cómo definir un dato y precisar el mensaje de salida.
- [Haciendo la compra](https://aceptaelreto.com/problem/statement.php?id=701) ilustra la descripción de casos con una marca de fin.
- [Haciendo cuentas](https://aceptaelreto.com/problem/statement.php?id=702) enlaza una pregunta cotidiana con un formato de entrada y un resultado por mes.
