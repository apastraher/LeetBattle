CREATE TABLE public.invitaciones_duelo (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mensaje_id bigint NOT NULL UNIQUE REFERENCES public.mensajes_amigos(id) ON DELETE CASCADE,
    emisor_id bigint NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    destinatario_id bigint NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    dificultad text NOT NULL CHECK (dificultad IN ('facil','media','dificil')),
    expira_en timestamptz NOT NULL DEFAULT clock_timestamp() + interval '2 minutes',
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aceptada','rechazada','cancelada')),
    duelo_id bigint UNIQUE REFERENCES public.duelos(id) ON DELETE CASCADE,
    CHECK (emisor_id <> destinatario_id),
    CHECK ((estado = 'aceptada') = (duelo_id IS NOT NULL))
);

CREATE INDEX invitaciones_pendientes_idx ON public.invitaciones_duelo
    (least(emisor_id, destinatario_id), greatest(emisor_id, destinatario_id), expira_en)
    WHERE estado = 'pendiente';

CREATE VIEW public.estado_invitaciones AS
SELECT i.id, i.mensaje_id, i.emisor_id, i.destinatario_id, i.dificultad, i.expira_en,
    CASE WHEN i.estado = 'pendiente' AND i.expira_en <= statement_timestamp() THEN 'caducada' ELSE i.estado END AS estado,
    d.codigo, d.estado AS estado_duelo, statement_timestamp() AS servidor_ahora
FROM public.invitaciones_duelo i LEFT JOIN public.duelos d ON d.id = i.duelo_id;
