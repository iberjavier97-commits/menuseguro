-- ==========================================================================
-- MenúSeguro · actualización 2 (platos revisados y aceptaciones)
-- Solo si ya habías ejecutado esquema.sql antes. Supabase → SQL Editor →
-- New query → pega esto → Run. Se puede ejecutar más de una vez.
-- ==========================================================================
alter table public.dishes      add column if not exists reviewed boolean not null default false;
alter table public.restaurants add column if not exists terms_accepted_at timestamptz;
alter table public.profiles    add column if not exists consent_at timestamptz;
