ALTER TABLE public.duelos
  ADD COLUMN codigo text UNIQUE CHECK (codigo ~ '^[A-F0-9]{12}$'),
  ADD COLUMN creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN motivo text CHECK (motivo IN ('solucion', 'abandono', 'cancelado'));
CREATE UNIQUE INDEX envios_duelo_pendiente_idx ON public.envios (duelo_id, usuario_id)
  WHERE duelo_id IS NOT NULL AND veredicto = 'pendiente';
CREATE INDEX envios_cola_idx ON public.envios (enviado_en, id) WHERE veredicto = 'pendiente';
CREATE INDEX duelos_activos_idx ON public.duelos (id) WHERE estado IN ('en_espera','en_curso');
