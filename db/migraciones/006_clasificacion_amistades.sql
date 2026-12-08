CREATE TABLE public.rangos (
    id text PRIMARY KEY,
    nombre text NOT NULL UNIQUE,
    puntos_minimos integer NOT NULL UNIQUE CHECK (puntos_minimos >= 0)
);

INSERT INTO public.rangos (id, nombre, puntos_minimos) VALUES
    ('bronce', 'Bronce', 0),
    ('plata', 'Plata', 1500),
    ('oro', 'Oro', 3000),
    ('diamante', 'Diamante', 5000),
    ('maestro', 'Maestro', 8000);

CREATE INDEX usuarios_clasificacion_idx ON public.usuarios (puntuacion DESC, id);

CREATE TABLE public.amistades (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    solicitante_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    destinatario_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada')),
    creada_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (solicitante_id <> destinatario_id)
);

-- Una sola relación por pareja, independientemente de quién la solicite.
CREATE UNIQUE INDEX amistades_pareja_unica ON public.amistades
    (LEAST(solicitante_id, destinatario_id), GREATEST(solicitante_id, destinatario_id));
CREATE INDEX amistades_destinatario_idx ON public.amistades (destinatario_id);
CREATE INDEX amistades_solicitante_idx ON public.amistades (solicitante_id);
