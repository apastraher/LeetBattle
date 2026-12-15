CREATE TABLE public.amistades (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    solicitante_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    destinatario_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada')),
    creada_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    leido_solicitante bigint NOT NULL DEFAULT 0 CHECK (leido_solicitante >= 0),
    leido_destinatario bigint NOT NULL DEFAULT 0 CHECK (leido_destinatario >= 0),
    CHECK (solicitante_id <> destinatario_id)
);

CREATE UNIQUE INDEX amistades_pareja_unica ON public.amistades
    (LEAST(solicitante_id, destinatario_id), GREATEST(solicitante_id, destinatario_id));
CREATE INDEX amistades_destinatario_idx ON public.amistades (destinatario_id);
CREATE INDEX amistades_solicitante_idx ON public.amistades (solicitante_id);

CREATE TABLE public.mensajes_amigos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    amistad_id bigint NOT NULL REFERENCES public.amistades (id) ON DELETE CASCADE,
    emisor_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    contenido text NOT NULL CHECK (char_length(contenido) BETWEEN 1 AND 2000 AND btrim(contenido) <> ''),
    enviado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    clave_cliente uuid NOT NULL,
    UNIQUE (amistad_id, emisor_id, clave_cliente)
);

CREATE INDEX mensajes_amigos_conversacion_idx ON public.mensajes_amigos (amistad_id, id DESC);
