-- Se habilita cada ejercicio cuando tiene una batería privada revisada.
ALTER TABLE public.ejercicios ADD COLUMN evaluacion_habilitada boolean NOT NULL DEFAULT false;
UPDATE public.ejercicios SET evaluacion_habilitada = true
WHERE fuente = 'aceptaelreto.com' AND id_en_fuente = '116';

ALTER TABLE public.envios
    ADD COLUMN mensaje text,
    ADD COLUMN diagnostico text,
    ADD COLUMN evaluado_en timestamptz;

-- Un envío pendiente por jugador en práctica; los duelos tendrán su propia cola.
CREATE UNIQUE INDEX envios_practica_pendiente_usuario_idx ON public.envios (usuario_id)
    WHERE veredicto = 'pendiente' AND duelo_id IS NULL;
CREATE INDEX envios_practica_cola_idx ON public.envios (enviado_en, id)
    WHERE veredicto = 'pendiente' AND duelo_id IS NULL;
