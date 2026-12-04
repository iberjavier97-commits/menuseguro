-- ==========================================================================
-- MenúSeguro · actualización 3 (borrar la cuenta desde la app)
-- Supabase → SQL Editor → New query → pega esto → Run. Se puede ejecutar más de una vez.
--
-- Permite que cada usuario borre SU cuenta (correo incluido) desde la app.
-- Por cascada se borran también su restaurante, sus platos y su perfil de alergias.
-- ==========================================================================
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'No has iniciado sesión'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
