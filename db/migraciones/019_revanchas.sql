ALTER TABLE public.invitaciones_duelo
    ALTER COLUMN mensaje_id DROP NOT NULL,
    ADD COLUMN duelo_origen_id bigint REFERENCES public.duelos(id) ON DELETE CASCADE,
    ADD CONSTRAINT invitacion_origen_unico CHECK (num_nonnulls(mensaje_id, duelo_origen_id) = 1);

CREATE INDEX revanchas_emisor_idx ON public.invitaciones_duelo (emisor_id, expira_en)
    WHERE duelo_origen_id IS NOT NULL;
CREATE INDEX revanchas_destinatario_idx ON public.invitaciones_duelo (destinatario_id, expira_en)
    WHERE duelo_origen_id IS NOT NULL;
