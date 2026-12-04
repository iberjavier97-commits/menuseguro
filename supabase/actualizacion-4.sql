-- ==========================================================================
-- MenúSeguro · actualización 4 (menú del día o carta fija, con secciones propias)
-- Supabase → SQL Editor → New query → pega esto → Run. Se puede ejecutar más de una vez.
--
-- Cada restaurante elige cómo trabaja:
--   'dia'   = menú del día: los platos cambian cada día y el menú se vacía a las 12.
--   'carta' = carta fija: los platos son siempre los mismos y no se vacían.
-- Los restaurantes que ya existían se quedan sin tipo: la app se lo pregunta al entrar.
-- Con carta fija, las secciones (Carnes, Pescados, Pizzas…) las pone el restaurante.
-- ==========================================================================
alter table public.restaurants add column if not exists kind text check (kind in ('dia','carta'));

-- Secciones de la carta: [{"id":"…","n":"Carnes"}, …]. Vacío = Entrantes, Principales y Postres.
alter table public.restaurants add column if not exists sections jsonb
  check (sections is null or (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) <= 30));

-- Cada plato guarda en "course" su sección: ya no solo primero (1), segundo (2) o postre (P)
alter table public.dishes drop constraint if exists dishes_course_check;
alter table public.dishes add constraint dishes_course_check check (char_length(course) between 1 and 12);

-- Los clientes (sin cuenta) tienen que poder leer el tipo para enseñar bien el menú
grant select (id, name, price, kind, sections, menu_date, menu_updated_at, created_at) on public.restaurants to anon;
