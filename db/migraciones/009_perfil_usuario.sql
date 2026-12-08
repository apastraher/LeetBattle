ALTER TABLE public.usuarios
    ADD COLUMN nombre text NOT NULL DEFAULT '' CHECK (length(nombre) <= 80),
    ADD COLUMN biografia text NOT NULL DEFAULT '' CHECK (length(biografia) <= 280),
    ADD COLUMN preferencias_editor jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(preferencias_editor) = 'object'),
    ADD COLUMN totp_secreto text,
    ADD COLUMN totp_ultimo_paso bigint NOT NULL DEFAULT -1,
    ADD COLUMN codigos_recuperacion text[] NOT NULL DEFAULT '{}',
    ADD COLUMN version_seguridad integer NOT NULL DEFAULT 0;
