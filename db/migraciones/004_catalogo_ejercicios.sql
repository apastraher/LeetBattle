-- Selección de los nueve ejercicios del mockup, del volumen con id 71 (Volumen 1).
-- Fuente: https://aceptaelreto.com/problems/volumes.php?vol=71
-- Enunciados adaptados; dificultad editorial de LeetBattle, no de la fuente.
-- El ejercicio 116 y sus ejemplos ya están en la migración 003.
INSERT INTO public.ejercicios (
    titulo, enunciado, dificultad, fuente, id_en_fuente,
    descripcion_entrada, descripcion_salida
) VALUES
(
    'Constante de Kaprekar',
    'Cuenta las iteraciones necesarias para llegar a 6174. En cada paso, completa el número con ceros hasta tener cuatro cifras, ordénalas de mayor a menor y de menor a mayor y resta el segundo valor al primero. Repite con el resultado. Si las cuatro cifras iniciales son iguales, usa 8 como respuesta; si empiezas en 6174, usa 0.',
    'media', 'aceptaelreto.com', '100',
    'La primera línea contiene la cantidad de casos. Después aparece un número de entre 0 y 9999 por caso; los ceros iniciales forman parte de sus cuatro cifras.',
    'Escribe una línea por caso con el número de iteraciones, o el valor especial 8 cuando las cuatro cifras sean iguales.'
),
(
    'Móviles',
    'Determina si un móvil de brazos y pesos está equilibrado. Cada brazo debe cumplir peso izquierdo × distancia izquierda = peso derecho × distancia derecha. Un peso puede ser otro móvil: utiliza la suma de sus pesos y comprueba también el equilibrio de todos los brazos interiores.',
    'dificil', 'aceptaelreto.com', '104',
    'Cada brazo se describe con cuatro enteros: peso izquierdo, distancia izquierda, peso derecho y distancia derecha. Un peso 0 anuncia un submóvil descrito a continuación; si ambos son 0, se describe primero el izquierdo. Hay varios móviles completos. La línea 0 0 0 0 termina la entrada.',
    'Para cada móvil completo, escribe SI cuando todos sus brazos estén equilibrados y NO en caso contrario.'
),
(
    'Ventas',
    'Analiza las ventas de un bar que abre de martes a domingo. Averigua el día con mayores ventas, el de menores ventas y si el domingo se vendió estrictamente más que la media de los seis días. Si varios días comparten el máximo o el mínimo, indica EMPATE para ese resultado.',
    'facil', 'aceptaelreto.com', '105',
    'Cada semana contiene seis importes, en orden de martes a domingo. Se procesan semanas hasta encontrar -1 en el lugar del importe del martes; ese valor no genera salida.',
    'Escribe el día de máximo, el de mínimo y SI o NO según si el domingo supera la media. Separa los tres resultados con un espacio. Los días se escriben MARTES, MIERCOLES, JUEVES, VIERNES, SABADO y DOMINGO.'
),
(
    'Códigos de barras',
    'Valida códigos EAN. Excluyendo la última cifra de control, suma las cifras desde la derecha con pesos alternos 3 y 1. La cifra de control debe completar esa suma hasta un múltiplo de 10. En EAN-13, identifica además el país por su prefijo: 0=EEUU, 380=Bulgaria, 50=Inglaterra, 539=Irlanda, 560=Portugal, 70=Noruega, 759=Venezuela, 850=Cuba y 890=India.',
    'media', 'aceptaelreto.com', '106',
    'Lee un código por caso hasta la línea 0. Con hasta ocho cifras, es EAN-8; con entre nueve y trece, EAN-13. Completa con ceros por la izquierda hasta la longitud correspondiente.',
    'Escribe NO si el control es incorrecto. Si es correcto, escribe SI. Para EAN-13 correcto añade el país separado por un espacio; usa Desconocido si ningún prefijo coincide.'
),
(
    'Aprobar química',
    'Distribuye los electrones de un átomo siguiendo este orden de subniveles: 1s, 2s, 2p, 3s, 3p, 4s, 3d, 4p, 5s, 4d, 5p, 6s, 4f, 5d, 6p, 7s, 5f, 6d, 7p. Las capacidades de s, p, d y f son, respectivamente, 2, 6, 10 y 14 electrones. Llena cada subnivel antes de pasar al siguiente.',
    'media', 'aceptaelreto.com', '111',
    'Cada caso tiene un nombre de elemento de una palabra y hasta 50 letras, seguido de su número atómico Z entre 0 y 118. El nombre Exit termina la entrada y no va seguido de un número.',
    'Escribe los subniveles ocupados en el orden de llenado, añadiendo a cada nombre su cantidad de electrones, por ejemplo 1s2. Sepáralos con un espacio. Para Z=0, escribe 1s0.'
),
(
    'Semáforos sin parar',
    'Encuentra la velocidad constante más rápida para atravesar una avenida sin saltarse semáforos. Debe estar entre 0,1 m/s y el límite de la vía. Todos los semáforos acaban de cerrarse al salir. El último debe alcanzarse justo cuando abre o cierra. Se tolera pasar hasta 0,01 segundos después de un cierre; puede haber semáforos que nunca abren.',
    'dificil', 'aceptaelreto.com', '113',
    'Cada caso empieza con el número de semáforos (hasta 100) y la velocidad máxima en m/s. Le siguen tres enteros por semáforo: distancia desde el anterior (o el inicio), segundos cerrado y segundos abierto. El par 0 0 termina la entrada.',
    'Escribe el tiempo en segundos que requiere el recorrido más rápido que cumple las condiciones. Si ninguna velocidad válida lo permite, escribe IMPOSIBLE.'
),
(
    'Chicles de regalo',
    'Una promoción permite canjear envoltorios por chicles. Cada chicle consumido deja otro envoltorio que también se puede canjear. Calcula cuántos chicles puedes comer en total y los envoltorios que sobran cuando no puedas seguir. Detecta las promociones que permiten continuar indefinidamente.',
    'facil', 'aceptaelreto.com', '121',
    'Cada caso contiene tres enteros de 0 a 1000000000: envoltorios necesarios para un canje, chicles recibidos por canje y chicles comprados inicialmente. El primero es positivo, salvo en la línea final 0 0 0, que no genera salida.',
    'Escribe el total consumido y los envoltorios restantes, separados por un espacio. Si puedes conseguir chicles indefinidamente, escribe RUINA.'
),
(
    'Números vampiro',
    'Un número vampiro tiene una cantidad par de cifras y puede expresarse como el producto de dos factores con la mitad de cifras cada uno. Al juntar las cifras de los factores se deben obtener exactamente las del número original, incluidas sus repeticiones. Los dos factores no pueden acabar a la vez en cero. Determina si existe una pareja que cumpla todas las condiciones.',
    'media', 'aceptaelreto.com', '125',
    'El primer entero indica cuántos casos se comprobarán. Cada caso contiene un número de hasta nueve cifras decimales.',
    'Escribe una línea por caso: SI si el número es vampiro y NO si no lo es.'
);

-- Ejemplos públicos. No se crean envíos ni estadísticas de demostración.
INSERT INTO public.casos_prueba (ejercicio_id, entrada, salida_esperada, es_ejemplo)
SELECT e.id, ejemplos.entrada, ejemplos.salida, true
FROM (VALUES
    ('100', E'5\n3524\n1111\n1121\n6174\n1893\n', E'3\n8\n5\n0\n7\n'),
    ('104', E'0 2 0 4\n0 3 0 1\n1 1 1 1\n2 4 4 2\n1 6 3 2\n0 1 3 4\n2 3 3 2\n0 0 0 0\n', E'SI\nNO\n'),
    ('105', E'185.50\n250.36\n163.45\n535.20\n950.22\n450.38\n-1\n', E'SABADO JUEVES SI\n'),
    ('106', E'65839522\n65839521\n8414533043847\n5029365779425\n5129365779425\n0\n', E'SI\nNO\nSI Desconocido\nSI Inglaterra\nNO\n'),
    ('111', E'Cloro\n17\nCalcio\n20\nRubidio\n37\nHierro\n26\nExit\n', E'1s2 2s2 2p6 3s2 3p5\n1s2 2s2 2p6 3s2 3p6 4s2\n1s2 2s2 2p6 3s2 3p6 4s2 3d10 4p6 5s1\n1s2 2s2 2p6 3s2 3p6 4s2 3d6\n'),
    ('113', E'2 10\n50 10 4 50 10 10\n2 4\n50 10 4 50 10 10\n1 10\n10 110 100\n3 10\n100 31 1 1 30 1 1 31 1\n0 0\n', E'20\n50\nIMPOSIBLE\nIMPOSIBLE\n'),
    ('121', E'5 1 25\n5 1 5\n10 1 100\n2 5 20\n0 0 0\n', E'31 1\n6 1\n111 1\nRUINA\n'),
    ('125', E'4\n2187\n126\n1122\n536539\n', E'SI\nNO\nNO\nSI\n')
) AS ejemplos(id_en_fuente, entrada, salida)
JOIN public.ejercicios e ON e.fuente = 'aceptaelreto.com' AND e.id_en_fuente = ejemplos.id_en_fuente;
