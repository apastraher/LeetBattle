# Cómo redactar ejercicios de programación para LeetBattle

Aplica esta guía al crear o revisar cualquier ejercicio de LeetBattle. Usa un español neutro, con palabras habituales y frases directas. El lector debe poder explicar qué tiene que calcular, escribir una entrada válida y predecir la salida exacta antes de empezar a programar.

## Criterio de redacción

Describe la situación como se la explicarías a alguien que está aprendiendo a programar. En Entrada y Salida, explica lo que el programa lee y escribe. Usa el presente y mantén el mismo nombre para cada concepto. Una frase breve basta si el ejercicio es sencillo.

- Prefiere palabras habituales en distintos países de habla española. Evita expresiones locales, frases literarias y palabras formales cuando haya una alternativa más directa. Por ejemplo, escribe «cambiar envoltorios por chicles» en lugar de «canjear envoltorios» o «hacer un canje».
- Explica primero qué representa cada dato. No obligues al lector a relacionar tres letras con tres significados para entender una línea de entrada. «Los envoltorios que se entregan, los chicles que se reciben y los chicles que se compran» es más claro que «e, r y n» seguidos de sus definiciones.
- Usa variables solo cuando simplifiquen una relación o eviten una repetición confusa. Un único *n* que indica cuántas líneas se leen puede ser útil. No es obligatorio asignar una letra a cada dato.
- Mantén los términos técnicos necesarios y explícalos al presentarlos: «cifra de control», «subnivel» o «colmillos» tienen una función en sus respectivos ejercicios. No sustituyas términos precisos por palabras vagas.
- Separa el significado de los datos y sus límites. Para varios valores, suele ser más fácil leer «ninguno es negativo ni supera 1 000 000 000» que tres desigualdades. Indica después las excepciones, como que el primer número debe ser mayor que cero.
- El contexto debe ayudar a entender el problema. No añadas personajes, historias ni introducciones que no aporten una regla o un objetivo.

Por ejemplo, en **Hola mundo**, cambia «Recibirás un entero n en una sola línea. Su valor estará entre 0 y 5, ambos incluidos, y determinará el número de saludos» por:

> La única línea contiene un entero *n* (0 ≤ *n* ≤ 5) que indica cuántos saludos se escriben.

En este caso una sola variable no dificulta la lectura. Si hay varios datos con significados distintos, explica su orden con palabras y reparte la información en frases o párrafos cortos.

## Estructura de un ejercicio

1. **Título y planteamiento.** Usa un título reconocible. Presenta solo el contexto que ayude a entender las reglas y termina con un objetivo concreto. Por ejemplo, «¿Qué jugador consiguió primero la puntuación más alta?». En un ejercicio de una línea puedes ir directamente al objetivo. Reserva las pistas sobre algoritmos para una ayuda aparte si se solicita.
2. **Entrada.** Describe los datos en el orden de lectura. Indica qué contiene cada línea, qué representa cada valor y cuáles son sus límites. Si una línea contiene varios datos, explica qué significa el primero, el segundo y los siguientes. Aclara el separador, cuántos elementos se leen y si ocupan una línea o varias. Si una variable resulta útil, escríbela en cursiva; escribe los valores literales como `FIN` en código. Termina explicando cómo se reconoce el final de la entrada.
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

Si la marca de fin contiene varios números, indica que deben coincidir todos. Por ejemplo, `0 0 0` termina la entrada de Chicles de regalo; una compra de cero chicles en un caso como `3 1 0` es válida y sí genera salida. No elimines la marca de fin al simplificar la explicación.

## Ejemplo de entrada con varios datos

Para **Chicles de regalo**, describe los tres valores sin asignar una letra a cada uno:

> La entrada contiene varios casos de prueba, uno por línea. Cada línea tiene tres enteros separados por espacios que indican, en este orden, cuántos envoltorios hay que entregar, cuántos chicles se reciben a cambio y cuántos chicles se compran inicialmente.
>
> En cada caso, ningún número es negativo ni supera 1 000 000 000. El número de envoltorios que hay que entregar es siempre mayor que cero.
>
> La línea `0 0 0` marca el final de la entrada y no genera ninguna salida.

En la interfaz actual se muestran párrafos, variables en cursiva y literales en código. No guardes listas Markdown, tablas ni etiquetas HTML en los campos del enunciado: el visor no los interpreta. Esta guía sí puede usar listas para explicar las reglas de redacción.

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
- Comprueba el orden de los datos, el número de líneas, los límites incluidos, las marcas de fin y los casos con cero. Revisa también los empates, los espacios de salida y la diferencia entre «mayor» y «mayor o igual».
- Lee la entrada sin consultar las letras del planteamiento: debería entenderse por sí sola. Sustituye palabras innecesariamente formales por expresiones comunes y conserva los términos técnicos que sí se hayan explicado.
- En una revisión de estilo, conserva títulos, reglas, ejemplos y pruebas. Actualiza los campos de texto mediante una nueva migración; no edites una migración aplicada. Comprueba la página de práctica y el diálogo del catálogo, ya que muestran el mismo contenido.

## Referencias de estilo

Toma como referencia la organización y la precisión de Acepta el Reto. Escribe para LeetBattle historias, frases y ejemplos propios.

- [Índice indicado para el proyecto](https://aceptaelreto.com/problems/volumes.php/?vol=71)
- [¡Hola mundo!](https://aceptaelreto.com/problem/statement.php?id=116) muestra cómo definir un dato y precisar el mensaje de salida.
- [Haciendo la compra](https://aceptaelreto.com/problem/statement.php?id=701) ilustra la descripción de casos con una marca de fin.
- [Haciendo cuentas](https://aceptaelreto.com/problem/statement.php?id=702) enlaza una pregunta cotidiana con un formato de entrada y un resultado por mes.
