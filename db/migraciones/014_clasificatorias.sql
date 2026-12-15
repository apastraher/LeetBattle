ALTER TABLE public.duelos
  ADD COLUMN modalidad text NOT NULL DEFAULT 'casual' CHECK (modalidad IN ('casual', 'clasificatoria')),
  ADD COLUMN puntuado_en timestamptz;
ALTER TABLE public.duelos DROP CONSTRAINT duelos_motivo_check;
ALTER TABLE public.duelos ADD CONSTRAINT duelos_motivo_check
  CHECK (motivo IN ('solucion', 'abandono', 'cancelado', 'desconexion', 'doble_desconexion'));
ALTER TABLE public.participantes_duelo
  ADD COLUMN ultima_presencia timestamptz NOT NULL DEFAULT clock_timestamp();

CREATE TABLE public.cola_clasificatoria (
  usuario_id bigint PRIMARY KEY REFERENCES public.usuarios(id) ON DELETE CASCADE,
  ticket uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  ultima_presencia timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX cola_clasificatoria_espera_idx ON public.cola_clasificatoria(creado_en);
