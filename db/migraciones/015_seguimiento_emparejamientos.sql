-- Permite recuperar la partida asignada aunque termine antes del siguiente sondeo.
ALTER TABLE public.participantes_duelo ADD COLUMN ticket_clasificatoria uuid UNIQUE;
