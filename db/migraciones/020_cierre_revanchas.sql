ALTER TABLE public.invitaciones_duelo
    ADD COLUMN resuelta_en timestamptz,
    ADD COLUMN cierre_automatico boolean NOT NULL DEFAULT false;

CREATE INDEX revanchas_origen_estado_idx ON public.invitaciones_duelo (duelo_origen_id, estado)
    WHERE duelo_origen_id IS NOT NULL;
