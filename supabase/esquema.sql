-- ==========================================================================
-- MenúSeguro · esquema de base de datos para Supabase
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo esto → Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- ==========================================================================

-- ---------- Restaurantes (una fila por cuenta de restaurante) ----------
create table if not exists public.restaurants (
  id              uuid primary key default gen_random_uuid(),
  owner           uuid not null unique references auth.users(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 80),
  price           text default '' check (char_length(price) <= 20),
  menu_date       date not null default current_date,      -- día del menú publicado
  menu_updated_at timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

-- ---------- Platos (la "biblioteca" de cada restaurante) ----------
create table if not exists public.dishes (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null default '' check (char_length(name) <= 120),
  course        text not null check (char_length(course) between 1 and 12),  -- menú del día: 1, 2, P (primero, segundo, postre); carta: id de la sección
  contains      text[] not null default '{}',                     -- alérgenos que contiene
  traces        text[] not null default '{}',                     -- puede contener trazas
  on_today      boolean not null default true,                    -- se sirve en el menú de hoy
  position      int not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists dishes_restaurant_idx on public.dishes(restaurant_id);

-- Solo se aceptan los 14 alérgenos oficiales
create or replace function public.valid_allergens(a text[]) returns boolean
language sql immutable as $$
  select a <@ array['gluten','crust','huevo','pescado','cacahuete','soja','lacteos',
                    'frutos','apio','mostaza','sesamo','sulfitos','altramuces','moluscos']
$$;
alter table public.dishes drop constraint if exists dishes_allergens_ok;
alter table public.dishes add constraint dishes_allergens_ok
  check (public.valid_allergens(contains) and public.valid_allergens(traces));

-- ---------- Perfiles de clientes alérgicos (privados) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  allergens  text[] not null default '{}' check (public.valid_allergens(allergens)),
  traces     boolean not null default false,       -- true = tolera trazas
  updated_at timestamptz not null default now()
);

-- ---------- Añadidos (versión 2): platos revisados y aceptaciones ----------
-- reviewed: el restaurante ha confirmado los alérgenos de ese plato.
--           Si no, el cliente lo ve aparte, como "Sin revisar".
alter table public.dishes      add column if not exists reviewed boolean not null default false;
-- Cuándo aceptó el restaurante las condiciones de uso
alter table public.restaurants add column if not exists terms_accepted_at timestamptz;
-- Cuándo dio el cliente su consentimiento para guardar sus alergias (dato de salud, RGPD art. 9)
alter table public.profiles    add column if not exists consent_at timestamptz;

-- ---------- Añadido (versión 4): tipo de restaurante ----------
-- kind: 'dia' = menú del día (cambia cada día) · 'carta' = carta fija (siempre la misma).
-- Vacío en restaurantes antiguos: la app se lo pregunta al entrar.
alter table public.restaurants add column if not exists kind text check (kind in ('dia','carta'));
-- sections: secciones de la carta que pone el restaurante, [{"id":"…","n":"Carnes"}, …].
-- Vacío = Entrantes, Principales y Postres. Cada plato guarda en "course" el id de su sección.
alter table public.restaurants add column if not exists sections jsonb
  check (sections is null or (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) <= 30));
alter table public.dishes drop constraint if exists dishes_course_check;
alter table public.dishes add constraint dishes_course_check check (char_length(course) between 1 and 12);

-- ==========================================================================
-- Seguridad (Row Level Security)
--   · Cualquiera puede LEER restaurantes y platos (es lo que ve el QR).
--   · Solo el dueño puede crear/cambiar/borrar su restaurante y sus platos.
--   · Cada cliente solo puede ver y cambiar SU perfil de alergias.
-- ==========================================================================
alter table public.restaurants enable row level security;
alter table public.dishes      enable row level security;
alter table public.profiles    enable row level security;

drop policy if exists "restaurantes: lectura pública" on public.restaurants;
drop policy if exists "restaurantes: el dueño crea"   on public.restaurants;
drop policy if exists "restaurantes: el dueño edita"  on public.restaurants;
drop policy if exists "restaurantes: el dueño borra"  on public.restaurants;
create policy "restaurantes: lectura pública" on public.restaurants for select using (true);
create policy "restaurantes: el dueño crea"   on public.restaurants for insert with check (owner = auth.uid());
create policy "restaurantes: el dueño edita"  on public.restaurants for update using (owner = auth.uid()) with check (owner = auth.uid());
create policy "restaurantes: el dueño borra"  on public.restaurants for delete using (owner = auth.uid());

drop policy if exists "platos: lectura pública" on public.dishes;
drop policy if exists "platos: el dueño gestiona" on public.dishes;
create policy "platos: lectura pública" on public.dishes for select using (true);
create policy "platos: el dueño gestiona" on public.dishes for all
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.owner = auth.uid()))
  with check (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.owner = auth.uid()));

drop policy if exists "perfil: solo el propio" on public.profiles;
create policy "perfil: solo el propio" on public.profiles for all
  using (id = auth.uid()) with check (id = auth.uid());

-- Permisos de la API (por si el proyecto no los da automáticamente a tablas nuevas).
-- Las reglas RLS de arriba siguen decidiendo qué filas ve y cambia cada uno.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.restaurants, public.dishes, public.profiles to authenticated;
grant select on public.dishes to anon;

-- No exponer quién es el dueño de cada restaurante a los visitantes anónimos
revoke select on public.restaurants from anon;
grant select (id, name, price, kind, sections, menu_date, menu_updated_at, created_at) on public.restaurants to anon;

-- ==========================================================================
-- Tiempo real: el cliente ve los cambios del menú sin recargar
-- ==========================================================================
alter table public.dishes replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.dishes;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.restaurants;
exception when duplicate_object then null; end $$;

-- ==========================================================================
-- Borrar la cuenta desde la app (correo incluido; por cascada, también
-- restaurante, platos y perfil). Solo puede borrar la suya propia.
-- ==========================================================================
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'No has iniciado sesión'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
