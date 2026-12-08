-- Revisión editorial según GUIA_ENUNCIADOS.md.
-- Conserva los títulos, reglas, límites, dificultad e identificadores originales.
-- Los campos de texto admiten párrafos, *variables* y `literales` en la interfaz.
UPDATE public.ejercicios e
SET enunciado = revision.enunciado,
    descripcion_entrada = revision.entrada,
    descripcion_salida = revision.salida
FROM (VALUES
    ('116',
     $texto$Un saludo puede ser suficiente para comprobar que un programa funciona. Escribe `Hola mundo.` tantas veces como indique la entrada.$texto$,
     $texto$La única línea contiene un entero *n* (0 ≤ *n* ≤ 5) que indica cuántos saludos se escriben.$texto$,
     $texto$Se escriben *n* líneas, cada una con el texto exacto `Hola mundo.`, incluido el punto final. Si *n* vale 0, no se escribe ninguna línea.$texto$),
    ('100',
     $texto$En el club de matemáticas hay un juego con números de cuatro cifras. En cada vuelta se ordenan sus cifras de mayor a menor para formar un número y de menor a mayor para formar otro. Se resta el menor del mayor y se continúa con el resultado, añadiendo ceros a la izquierda cuando hagan falta para mantener las cuatro cifras.

El juego termina al llegar a `6174`. ¿Cuántas vueltas hacen falta desde el número inicial? Si sus cuatro cifras son iguales, se usa el resultado especial `8`; si ya es `6174`, el resultado es `0`.$texto$,
     $texto$La primera línea contiene un entero *c*, el número de casos. Cada una de las *c* líneas siguientes contiene un entero *n* (0 ≤ *n* ≤ 9999). Se considera que *n* tiene cuatro cifras, completándolo con ceros a la izquierda si es necesario.$texto$,
     $texto$Se escribe una línea por caso con el número de vueltas hasta llegar a `6174`. Si las cuatro cifras iniciales son iguales, se escribe `8`. Si el número inicial es `6174`, se escribe `0`.$texto$),
    ('104',
     $texto$En un taller se construyen móviles con un brazo y un peso en cada extremo. Un brazo está en equilibrio cuando el peso izquierdo multiplicado por su distancia al punto de apoyo es igual al peso derecho multiplicado por su distancia.

En lugar de un peso puede colgar otro móvil. Su peso es la suma de todos los pesos que cuelgan de él; las cuerdas y los brazos no pesan. Para que el conjunto esté en equilibrio, deben estarlo tanto el brazo principal como todos los móviles que cuelgan de él. Determina si cada móvil cumple esta condición.$texto$,
     $texto$La entrada contiene varios móviles. Cada brazo ocupa una línea con cuatro enteros separados por espacios, en este orden: *pi*, *di*, *pd*, *dd*. Los valores *pi* y *pd* son los pesos izquierdo y derecho; *di* y *dd* son sus distancias al punto de apoyo. Las distancias son positivas y los pesos pueden valer 0.

Un peso `0` indica que en ese extremo cuelga otro móvil, cuya descripción aparece a continuación. Si ambos pesos valen `0`, se describe primero el móvil izquierdo completo y después el derecho.

La línea `0 0 0 0` marca el final de la entrada y no describe un móvil ni genera salida.$texto$,
     $texto$Se escribe una línea por cada móvil completo: `SI` si todos sus brazos están en equilibrio y `NO` en caso contrario. Los textos se escriben en mayúsculas y sin tilde.$texto$),
    ('105',
     $texto$El bar de Nora abre de martes a domingo y anota cuánto vende cada día. Al terminar la semana, Nora quiere saber qué día vendió más, qué día vendió menos y si las ventas del domingo superaron la media de los seis días.$texto$,
     $texto$Cada semana ocupa seis líneas con un importe por línea, en orden de martes a domingo. Los importes pueden tener decimales, escritos con punto.

Se leen semanas hasta encontrar `-1` en la línea que correspondería al martes. Ese valor marca el final de la entrada: no se leen los otros cinco importes ni se genera salida para esa semana.$texto$,
     $texto$Se escribe una línea por semana con tres resultados separados por un único espacio: el día de mayores ventas, el día de menores ventas y `SI` si las ventas del domingo son estrictamente mayores que la media semanal, o `NO` si no lo son.

Los días se escriben como `MARTES`, `MIERCOLES`, `JUEVES`, `VIERNES`, `SABADO` o `DOMINGO`. Si varios días comparten el máximo, se escribe `EMPATE` en el primer resultado; si comparten el mínimo, se escribe `EMPATE` en el segundo.$texto$),
    ('106',
     $texto$Una tienda revisa sus etiquetas antes de colocarlas en los productos. Cada código EAN termina con una cifra de control. Para comprobarla, se toman las otras cifras desde la derecha y se suman con pesos alternos 3 y 1, empezando por 3. La cifra de control debe ser la cifra entre 0 y 9 que, sumada a ese resultado, da un múltiplo de 10. Si el resultado ya es múltiplo de 10, la cifra de control es 0.

En los códigos EAN-13 también se identifica el país por el prefijo: `0` corresponde a `EEUU`; `380`, a `Bulgaria`; `50`, a `Inglaterra`; `539`, a `Irlanda`; `560`, a `Portugal`; `70`, a `Noruega`; `759`, a `Venezuela`; `850`, a `Cuba`; y `890`, a `India`. Comprueba qué códigos son válidos y, cuando corresponda, de qué país son.$texto$,
     $texto$Cada línea contiene un código de entre 1 y 13 cifras decimales, incluida la cifra de control. Si tiene hasta 8 cifras, se trata como EAN-8; si tiene entre 9 y 13, como EAN-13. En ambos casos se añaden ceros a la izquierda hasta completar la longitud correspondiente.

La línea `0` marca el final de la entrada y no genera salida.$texto$,
     $texto$Se escribe una línea por código. Si la cifra de control es incorrecta, se escribe `NO`. Si es correcta y el código es EAN-8, se escribe `SI`.

Si es correcto y EAN-13, se escribe `SI`, un espacio y el país indicado por el prefijo del código completado con ceros. Si el prefijo no está en la lista, se escribe `SI Desconocido`. Se respetan las mayúsculas y minúsculas de los nombres.$texto$),
    ('111',
     $texto$Una ficha de química muestra cómo se reparten los electrones de un elemento. Los subniveles se llenan en este orden: `1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p`.

Cada subnivel de tipo `s` admite 2 electrones; uno de tipo `p`, 6; uno de tipo `d`, 10; y uno de tipo `f`, 14. Se completa cada subnivel antes de pasar al siguiente. Escribe la configuración que corresponde al número de electrones de cada ficha.$texto$,
     $texto$Cada caso ocupa dos líneas. La primera contiene el nombre del elemento, una sola palabra de hasta 50 letras. La segunda contiene su número atómico *Z* (0 ≤ *Z* ≤ 118), que en este ejercicio indica cuántos electrones se reparten.

La línea `Exit` marca el final de la entrada. No va seguida de un número ni genera salida.$texto$,
     $texto$Se escribe una línea por elemento con los subniveles que tienen electrones, en el orden de llenado. Cada subnivel se escribe con su nombre seguido de la cantidad de electrones, sin separación entre ambos; por ejemplo, `1s2`. Los subniveles se separan con un único espacio. Para *Z* igual a 0, se escribe `1s0`.$texto$),
    ('113',
     $texto$Alba quiere recorrer una avenida a velocidad constante sin saltarse ningún semáforo. La velocidad debe ser como mínimo 0,1 m/s y no puede superar el límite de la avenida. Todos los semáforos acaban de cerrarse cuando Alba sale y repiten sus tiempos de cerrado y abierto.

Se permite pasar justo cuando un semáforo abre o cierra, e incluso hasta 0,01 segundos después del cierre. Un semáforo con tiempo abierto igual a 0 nunca abre. Además, Alba debe llegar al último semáforo justo cuando este abre o cierra. ¿Cuál es el menor tiempo en el que puede completar el recorrido?$texto$,
     $texto$Cada caso ocupa dos líneas. La primera contiene dos enteros separados por un espacio: *n*, el número de semáforos (1 ≤ *n* ≤ 100), y *v*, la velocidad máxima en m/s.

La segunda contiene *n* grupos de tres enteros, separados por espacios y en el orden en que se encuentran los semáforos. Cada grupo indica la distancia en metros desde el semáforo anterior (o desde el inicio para el primero), los segundos que permanece cerrado y los segundos que permanece abierto.

La línea `0 0` marca el final de la entrada y no va seguida de una segunda línea ni genera salida.$texto$,
     $texto$Se escribe una línea por avenida con el menor tiempo de recorrido, en segundos, que cumple todas las condiciones. Ese tiempo es entero, porque se llega al último semáforo en un cambio de estado y los tiempos de los semáforos son enteros. Si ninguna velocidad válida permite completar el recorrido, se escribe `IMPOSIBLE`.$texto$),
    ('121',
     $texto$Leo compra chicles y aprovecha una promoción: entrega un número de envoltorios y recibe a cambio varios chicles. Cada chicle que come, comprado o regalado, deja otro envoltorio que también puede canjear.

Calcula cuántos chicles puede comer en total y cuántos envoltorios conserva cuando ya no puede hacer otro canje. Si los canjes pueden continuar indefinidamente, indícalo.$texto$,
     $texto$Cada línea contiene tres enteros separados por espacios, en este orden: *e*, los envoltorios necesarios para un canje; *r*, los chicles que se reciben en cada canje; y *n*, los chicles comprados al principio. Se cumple 1 ≤ *e* ≤ 1000000000, 0 ≤ *r* ≤ 1000000000 y 0 ≤ *n* ≤ 1000000000.

La línea `0 0 0` marca el final de la entrada y no genera salida.$texto$,
     $texto$Se escribe una línea por caso con dos enteros separados por un espacio: el total de chicles que se comen, incluidos los comprados, y los envoltorios que quedan al terminar. Si se pueden obtener chicles indefinidamente a partir de la compra inicial, se escribe solo `RUINA`.$texto$),
    ('125',
     $texto$En una colección de números, algunos reciben el nombre de vampiros. Un número vampiro tiene una cantidad par de cifras y es el producto de dos factores con la mitad de cifras cada uno, llamados colmillos.

Las cifras de los dos colmillos, juntas y en cualquier orden, deben ser exactamente las del número original, con las mismas repeticiones. Además, los dos colmillos no pueden terminar a la vez en cero. Determina si cada número tiene al menos una pareja de colmillos que cumple estas reglas.$texto$,
     $texto$La primera línea contiene un entero *c*, el número de casos. Cada una de las *c* líneas siguientes contiene un número entero de hasta 9 cifras decimales.$texto$,
     $texto$Se escribe una línea por caso con `SI` si el número es vampiro y `NO` si no lo es. Los textos se escriben en mayúsculas y sin tilde.$texto$)
) AS revision(id_en_fuente, enunciado, entrada, salida)
WHERE e.fuente = 'aceptaelreto.com' AND e.id_en_fuente = revision.id_en_fuente;

-- Ejemplos propios para los ocho problemas del catálogo.
-- Se actualiza el ejemplo público inicial de cada uno, conservando su id.
-- El saludo conserva su ejemplo y las seis pruebas de la migración 003.
-- No se modifican casos privados, envíos ni la programación del reto diario.
UPDATE public.casos_prueba c
SET entrada = ejemplo.entrada, salida_esperada = ejemplo.salida
FROM public.ejercicios e
JOIN (VALUES
    ('100', E'4\n0000\n6174\n1000\n4321\n', E'8\n0\n5\n3\n'),
    ('104', E'2 3 3 2\n0 2 4 1\n1 2 1 1\n0 1 3 1\n1 2 2 1\n0 0 0 0\n', E'SI\nNO\nSI\n'),
    ('105', E'10\n20\n30\n40\n50\n60\n40\n40\n20\n30\n20\n30\n-1\n', E'DOMINGO MARTES SI\nEMPATE EMPATE NO\n'),
    ('106', E'123\n12345670\n12345671\n5600000000007\n1230000000000\n0\n', E'SI\nSI\nNO\nSI Portugal\nSI Desconocido\n'),
    ('111', E'Hidrogeno\n0\nHelio\n2\nCarbono\n6\nSodio\n11\nExit\n', E'1s0\n1s2\n1s2 2s2 2p2\n1s2 2s2 2p6 3s1\n'),
    ('113', E'1 5\n12 2 2\n2 4\n8 2 2 8 2 2\n1 5\n10 3 0\n1 1\n1 11 2\n0 0\n', E'4\n4\nIMPOSIBLE\nIMPOSIBLE\n'),
    ('121', E'3 1 7\n4 2 3\n2 2 2\n2 2 1\n3 0 6\n0 0 0\n', E'10 1\n3 3\nRUINA\n1 1\n6 0\n'),
    ('125', E'5\n1260\n1395\n1234\n126\n1530\n', E'SI\nSI\nNO\nNO\nSI\n')
) AS ejemplo(id_en_fuente, entrada, salida)
  ON e.fuente = 'aceptaelreto.com' AND e.id_en_fuente = ejemplo.id_en_fuente
WHERE c.ejercicio_id = e.id AND c.es_ejemplo
  AND c.id = (SELECT min(inicial.id) FROM public.casos_prueba inicial
              WHERE inicial.ejercicio_id = e.id AND inicial.es_ejemplo);
