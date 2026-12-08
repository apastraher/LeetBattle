ALTER TABLE public.usuarios
    ADD COLUMN foto_perfil bytea,
    ADD COLUMN foto_version uuid,
    ADD CONSTRAINT usuarios_foto_tamano CHECK (octet_length(foto_perfil) <= 131072),
    ADD CONSTRAINT usuarios_foto_completa CHECK ((foto_perfil IS NULL) = (foto_version IS NULL));
