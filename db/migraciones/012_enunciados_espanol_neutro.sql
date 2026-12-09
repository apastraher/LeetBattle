-- Revisión de los nueve enunciados según GUIA_ENUNCIADOS.md.
-- Solo cambia la redacción: conserva reglas, límites, títulos, ejemplos y pruebas.
UPDATE public.ejercicios e
SET enunciado = revision.enunciado,
    descripcion_entrada = revision.entrada,
    descripcion_salida = revision.salida
FROM (VALUES
    ('116',
     $texto$Escribe el saludo `Hola mundo.` tantas veces como indique la entrada.$texto$,
     $texto$La entrada contiene un único entero *n* que indica cuántos saludos hay que escribir. Su valor está entre 0 y 5, ambos incluidos.$texto$,
     $texto$Escribe *n* líneas con el texto exacto `Hola mundo.`, incluido el punto final. Si *n* vale 0, no escribas ninguna línea.$texto$),
    ('100',
     $texto$A partir de un número de cuatro cifras, forma dos números: uno con sus cifras ordenadas de mayor a menor y otro con las mismas cifras ordenadas de menor a mayor. Resta el segundo al primero y repite el proceso con el resultado. Si faltan cifras, añade ceros a la izquierda hasta tener cuatro.

Calcula cuántas veces hay que repetir este paso para llegar a `6174`. Si las cuatro cifras iniciales son iguales, el resultado que debes indicar es `8`. Si el número inicial ya es `6174`, el resultado es `0`.$texto$,
     $texto$La primera línea contiene el número de casos de prueba. Cada caso ocupa una línea con un entero entre 0 y 9999, ambos incluidos.

Todos los números se consideran de cuatro cifras. Si tienen menos, se completan con ceros a la izquierda.$texto$,
     $texto$Escribe una línea por caso con el número de pasos necesarios para llegar a `6174`. Si las cuatro cifras iniciales son iguales, escribe `8`. Si el número inicial es `6174`, escribe `0`.$texto$),
    ('104',
     $texto$Un móvil es un objeto que cuelga de un punto de apoyo. Tiene un brazo con un peso a cada lado. El brazo está en equilibrio cuando el peso de la izquierda multiplicado por su distancia al punto de apoyo es igual al peso de la derecha multiplicado por su distancia.

En cualquiera de los lados puede colgar otro móvil en lugar de un peso. En ese caso, su peso es la suma de todos los pesos que cuelgan de él. Los brazos y las cuerdas no pesan.

Determina si cada móvil está en equilibrio. Deben estarlo todos sus brazos, incluidos los de los móviles que cuelgan de él.$texto$,
     $texto$La entrada contiene varios móviles. Cada brazo se describe en una línea con cuatro enteros separados por espacios: el peso de la izquierda, su distancia al punto de apoyo, el peso de la derecha y su distancia al punto de apoyo, en ese orden. Las distancias son mayores que cero y los pesos no son negativos.

Un peso `0` indica que en ese lado cuelga otro móvil, cuya descripción aparece a continuación. Si los dos pesos son `0`, primero aparece la descripción completa del móvil de la izquierda y después la del móvil de la derecha.

La línea `0 0 0 0` marca el final de la entrada. No describe un móvil y no genera ninguna salida.$texto$,
     $texto$Escribe una línea por cada móvil completo: `SI` si todos sus brazos están en equilibrio o `NO` si alguno no lo está. Escribe ambos textos en mayúsculas y sin tilde.$texto$),
    ('105',
     $texto$Un bar abre de martes a domingo y registra sus ventas de cada día. Averigua qué día vendió más, qué día vendió menos y si las ventas del domingo fueron mayores que la media de los seis días.$texto$,
     $texto$La entrada contiene varias semanas. Cada semana ocupa seis líneas con las ventas de un día por línea, en orden de martes a domingo. Las cantidades pueden tener decimales, escritos con punto.

La entrada termina cuando aparece `-1` en la línea que correspondería al martes. No se leen los otros cinco días y no se escribe ningún resultado para esa semana.$texto$,
     $texto$Escribe una línea por semana con tres resultados separados por un único espacio. Primero, el día de mayores ventas; después, el día de menores ventas; por último, `SI` si las ventas del domingo son mayores que la media de los seis días o `NO` si son iguales o menores.

Los días se escriben como `MARTES`, `MIERCOLES`, `JUEVES`, `VIERNES`, `SABADO` y `DOMINGO`. Si varios días tienen las mismas ventas máximas, escribe `EMPATE` en el primer resultado. Si varios días tienen las mismas ventas mínimas, escribe `EMPATE` en el segundo.$texto$),
    ('106',
     $texto$Los códigos de barras EAN terminan con una cifra de control que permite comprobar si son válidos. Para calcularla, deja fuera la última cifra y recorre las demás de derecha a izquierda. Multiplica la primera por 3, la segunda por 1, la tercera por 3, y sigue alternando estos dos valores. Suma los resultados. La cifra de control es el número entre 0 y 9 que hay que añadir para obtener un múltiplo de 10. Si la suma ya es múltiplo de 10, la cifra de control es 0.

En los códigos EAN-13, las primeras cifras también indican el país: `0` corresponde a `EEUU`; `380`, a `Bulgaria`; `50`, a `Inglaterra`; `539`, a `Irlanda`; `560`, a `Portugal`; `70`, a `Noruega`; `759`, a `Venezuela`; `850`, a `Cuba`; y `890`, a `India`.

Comprueba si cada código es válido y, cuando sea EAN-13, indica también su país.$texto$,
     $texto$La entrada contiene un código por línea. Cada código tiene entre 1 y 13 cifras, incluida la cifra de control. Si tiene hasta 8 cifras, se considera EAN-8. Si tiene entre 9 y 13, se considera EAN-13. Añade ceros a la izquierda hasta completar 8 o 13 cifras, según corresponda.

La línea `0` marca el final de la entrada y no genera ninguna salida.$texto$,
     $texto$Escribe una línea por código. Si la cifra de control es incorrecta, escribe `NO`. Si es correcta y el código es EAN-8, escribe `SI`.

Si el código es válido y EAN-13, escribe `SI`, un espacio y el país que corresponde a sus primeras cifras después de añadir los ceros necesarios. Si no corresponde a ninguno de los países de la lista, escribe `SI Desconocido`. Respeta las mayúsculas y minúsculas de los nombres.$texto$),
    ('111',
     $texto$Los electrones de un elemento se reparten en grupos llamados subniveles. En este ejercicio se llenan en el siguiente orden: `1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p`.

Cada subnivel de tipo `s` puede contener hasta 2 electrones; uno de tipo `p`, hasta 6; uno de tipo `d`, hasta 10; y uno de tipo `f`, hasta 14. Hay que completar cada subnivel antes de pasar al siguiente.

Escribe cómo se reparten los electrones de cada elemento siguiendo estas reglas.$texto$,
     $texto$La entrada contiene varios casos de prueba. Cada caso ocupa dos líneas. La primera contiene el nombre del elemento: una sola palabra de hasta 50 letras. La segunda contiene su número atómico, un entero entre 0 y 118, ambos incluidos. En este ejercicio, ese número indica cuántos electrones hay que repartir.

La línea `Exit` marca el final de la entrada. No va seguida de un número y no genera ninguna salida.$texto$,
     $texto$Escribe una línea por elemento con los subniveles que contienen electrones, en el orden de llenado. Escribe el nombre de cada subnivel seguido de su cantidad de electrones, sin espacios entre ambos; por ejemplo, `1s2`. Separa los subniveles con un único espacio.

Si el número de electrones es 0, escribe `1s0`.$texto$),
    ('113',
     $texto$Quieres recorrer una avenida a velocidad constante sin pasar ningún semáforo en rojo. La velocidad debe ser como mínimo 0,1 m/s y no puede superar el límite de la avenida. Todos los semáforos se ponen en rojo al comenzar el recorrido y repiten sus tiempos en rojo y en verde.

Se permite pasar justo cuando un semáforo cambia de rojo a verde o de verde a rojo. También se permite pasar hasta 0,01 segundos después de que se ponga en rojo. Un semáforo cuyo tiempo en verde es 0 nunca permite pasar.

Además, debes llegar al último semáforo justo cuando cambia de rojo a verde o de verde a rojo. Calcula el menor tiempo en el que puedes completar el recorrido.$texto$,
     $texto$La entrada contiene varios casos de prueba, uno por avenida. Cada caso ocupa dos líneas. La primera contiene dos enteros separados por un espacio: el número de semáforos, entre 1 y 100, ambos incluidos, y la velocidad máxima en metros por segundo.

La segunda contiene un grupo de tres enteros por cada semáforo, en el orden en que se encuentran en la avenida. Todos los valores están separados por espacios. Cada grupo indica, en este orden, la distancia en metros desde el semáforo anterior, los segundos que permanece en rojo y los segundos que permanece en verde. Para el primer semáforo, la distancia se mide desde el inicio del recorrido.

La línea `0 0` marca el final de la entrada. No va seguida de una segunda línea y no genera ninguna salida.$texto$,
     $texto$Escribe una línea por avenida con el menor tiempo de recorrido, en segundos, que cumple todas las condiciones. El resultado es un entero, ya que la llegada al último semáforo coincide con un cambio de estado y sus tiempos son enteros.

Si no existe una velocidad válida que permita completar el recorrido, escribe `IMPOSIBLE`.$texto$),
    ('121',
     $texto$Una promoción permite cambiar envoltorios por chicles. Cada chicle que comes deja un envoltorio, tanto si lo has comprado como si lo has recibido en la promoción. Esos envoltorios también se pueden cambiar por más chicles.

Calcula cuántos chicles puedes comer en total a partir de la compra inicial y cuántos envoltorios te quedan cuando ya no puedes conseguir más. Si la promoción permite seguir consiguiendo chicles sin límite, indícalo.$texto$,
     $texto$La entrada contiene varios casos de prueba, uno por línea. Cada línea tiene tres enteros separados por espacios que indican, en este orden, cuántos envoltorios hay que entregar, cuántos chicles se reciben a cambio y cuántos chicles se compran inicialmente.

En cada caso, ningún número es negativo ni supera 1 000 000 000. El número de envoltorios que hay que entregar es siempre mayor que cero.

La línea `0 0 0` marca el final de la entrada y no genera ninguna salida.$texto$,
     $texto$Escribe una línea por caso con dos enteros separados por un espacio: el total de chicles que puedes comer, incluidos los comprados, y los envoltorios que quedan al terminar.

Si puedes conseguir chicles sin límite a partir de la compra inicial, escribe únicamente `RUINA`.$texto$),
    ('125',
     $texto$Un número vampiro tiene una cantidad par de cifras y se puede obtener multiplicando dos números que tienen la mitad de cifras cada uno. Estos dos números se llaman colmillos.

Al juntar las cifras de los dos colmillos, deben aparecer exactamente las mismas cifras que en el número original. El orden puede cambiar, pero cada cifra debe aparecer el mismo número de veces. Además, los dos colmillos no pueden terminar a la vez en cero.

Determina si cada número tiene al menos una pareja de colmillos que cumple estas condiciones.$texto$,
     $texto$La primera línea contiene el número de casos de prueba. Cada caso ocupa una línea con un número entero de hasta 9 cifras.$texto$,
     $texto$Escribe una línea por caso con `SI` si el número es vampiro o `NO` si no lo es. Escribe ambos textos en mayúsculas y sin tilde.$texto$)
) AS revision(id_en_fuente, enunciado, entrada, salida)
WHERE e.fuente = 'aceptaelreto.com' AND e.id_en_fuente = revision.id_en_fuente;
