CREATE TABLE public.reportes_chat (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    denunciante_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    denunciado_id bigint REFERENCES public.usuarios (id) ON DELETE SET NULL,
    amistad_id bigint REFERENCES public.amistades (id) ON DELETE SET NULL,
    alias_denunciante text NOT NULL,
    alias_denunciado text NOT NULL,
    motivo text NOT NULL CHECK (motivo IN ('acoso', 'spam', 'contenido_inapropiado', 'otro')),
    detalles text NOT NULL DEFAULT '' CHECK (char_length(detalles) <= 1000),
    mensajes jsonb NOT NULL CHECK (jsonb_typeof(mensajes) = 'array' AND jsonb_array_length(mensajes) BETWEEN 1 AND 50),
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (denunciante_id, amistad_id)
);

CREATE INDEX reportes_chat_denunciado_idx ON public.reportes_chat (denunciado_id);
CREATE INDEX reportes_chat_amistad_idx ON public.reportes_chat (amistad_id);
